import { randomBytes, createHmac, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import * as JWT from 'jsonwebtoken'
import { OAuth2Client } from 'google-auth-library'
import { db, eq, sql } from '@repo/database'
import { usersTable } from '@repo/database/models/user'
import {
    type CreateUserWithEmailAndPasswordInputType, GenerateUserTokenPayloadType,
    SignInUserWithEmailAndPasswordInputType, type LoginWithGoogleInputType,
    createUserWithEmailAndPasswordInput, generateUserTokenPayload,
    signInUserWithEmailAndPasswordInput, loginWithGoogleInput,
} from './model'
import { ServiceError } from '../errors'
import { env } from '../env'

const scrypt = promisify(scryptCallback) as (password: string, salt: string, keylen: number) => Promise<Buffer>

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID)

/** How long a login session lasts. Keep in sync with the auth cookie maxAge. */
export const SESSION_DURATION_SECONDS = 30 * 24 * 60 * 60 // 30 days

const SCRYPT_PREFIX = 'scrypt$'
const SCRYPT_KEY_LENGTH = 64

const INVALID_CREDENTIALS = 'Invalid email address or password'

function safeEqualHex(a: string, b: string) {
    const bufA = Buffer.from(a, 'hex')
    const bufB = Buffer.from(b, 'hex')
    if (bufA.length !== bufB.length || bufA.length === 0) return false
    return timingSafeEqual(bufA, bufB)
}

class UserService {

    private async getUserByEmail(email: string) {
        // Case-insensitive so accounts created before emails were normalised still match.
        const result = await db.select().from(usersTable).where(sql`lower(${usersTable.email}) = ${email.toLowerCase()}`)
        if (!result || result.length === 0) return null
        return result[0]
    }

    private async generateUserToken(payload: GenerateUserTokenPayloadType) {
        const { id } = await generateUserTokenPayload.parseAsync(payload)
        const token = JWT.sign({ id }, env.JWT_SECRET, { expiresIn: SESSION_DURATION_SECONDS })
        return { token }
    }

    private async verifyUserToken(token: string): Promise<GenerateUserTokenPayloadType> {
        try {
            const decoded = JWT.verify(token, env.JWT_SECRET)
            // Tokens issued before expiry was added have no `exp` and would never expire — reject them.
            if (typeof decoded !== 'object' || typeof decoded.exp !== 'number') throw new Error('Token has no expiry')
            return await generateUserTokenPayload.parseAsync(decoded)
        } catch {
            throw new ServiceError('UNAUTHORIZED', 'Invalid or expired session')
        }
    }

    public async getUserInfoById(id: string) {
        const user = await db.select({
            id: usersTable.id,
            email: usersTable.email,
            fullName: usersTable.fullName,
            profileImageUrl: usersTable.profileImageUrl,
        }).from(usersTable).where(eq(usersTable.id, id))

        if (!user || user.length === 0) throw new ServiceError('UNAUTHORIZED', 'Your account no longer exists')

        return user[0]!
    }

    /** New hashes use scrypt and are stored as `scrypt$<hex>`. */
    private async hashPassword(salt: string, password: string) {
        const derived = await scrypt(password, salt, SCRYPT_KEY_LENGTH)
        return SCRYPT_PREFIX + derived.toString('hex')
    }

    /** Hashes created before the scrypt switch: a single HMAC-SHA256 round. */
    private legacyHash(salt: string, password: string) {
        return createHmac('sha256', salt).update(password).digest('hex')
    }

    private async verifyPassword(salt: string, stored: string, password: string) {
        if (stored.startsWith(SCRYPT_PREFIX)) {
            const derived = await scrypt(password, salt, SCRYPT_KEY_LENGTH)
            return { valid: safeEqualHex(derived.toString('hex'), stored.slice(SCRYPT_PREFIX.length)), legacy: false }
        }
        return { valid: safeEqualHex(this.legacyHash(salt, password), stored), legacy: true }
    }

    public async createUserWithEmailAndPassword(payload: CreateUserWithEmailAndPasswordInputType) {
        const { fullName, password } = await createUserWithEmailAndPasswordInput.parseAsync(payload)
        const email = payload.email.trim().toLowerCase()

        const existingUserWithEmail = await this.getUserByEmail(email)
        if (existingUserWithEmail) throw new ServiceError('CONFLICT', 'An account with this email already exists')

        const salt = randomBytes(16).toString('hex')
        const hash = await this.hashPassword(salt, password)

        const userInsertResult = await db.insert(usersTable).values({ email, fullName, password: hash, salt }).returning({
            id: usersTable.id
        })

        if (!userInsertResult || userInsertResult.length === 0 || !userInsertResult[0]?.id) throw new Error(`something went wrong while creating a user`)

        const userId = userInsertResult[0].id
        const { token } = await this.generateUserToken({ id: userId })

        return {
            id: userId,
            token
        }
    }

    public async signInUserWithEmailAndPassword(payload: SignInUserWithEmailAndPasswordInputType) {
        const { password } = await signInUserWithEmailAndPasswordInput.parseAsync(payload)
        const email = payload.email.trim().toLowerCase()

        const existingUser = await this.getUserByEmail(email)
        // Same message for "no such user" and "wrong password" so the form can't be used to discover accounts.
        if (!existingUser) throw new ServiceError('UNAUTHORIZED', INVALID_CREDENTIALS)

        if (!existingUser.password || !existingUser.salt) {
            throw new ServiceError('BAD_REQUEST', 'This account uses Google sign-in. Please continue with Google.')
        }

        const { valid, legacy } = await this.verifyPassword(existingUser.salt, existingUser.password, password)
        if (!valid) throw new ServiceError('UNAUTHORIZED', INVALID_CREDENTIALS)

        // Transparently upgrade old HMAC hashes to scrypt on successful login.
        if (legacy) {
            const salt = randomBytes(16).toString('hex')
            const hash = await this.hashPassword(salt, password)
            await db.update(usersTable).set({ salt, password: hash }).where(eq(usersTable.id, existingUser.id))
        }

        const { token } = await this.generateUserToken({ id: existingUser.id })

        return {
            id: existingUser.id,
            token
        }

    }

    public async loginWithGoogle(payload: LoginWithGoogleInputType) {
        const { credential } = await loginWithGoogleInput.parseAsync(payload)

        let googlePayload
        try {
            const ticket = await googleClient.verifyIdToken({
                idToken: credential,
                audience: env.GOOGLE_CLIENT_ID,
            })
            googlePayload = ticket.getPayload()
        } catch {
            throw new ServiceError('UNAUTHORIZED', 'Invalid Google credential')
        }

        if (!googlePayload || !googlePayload.email) throw new ServiceError('UNAUTHORIZED', 'Invalid Google credential')
        if (googlePayload.email_verified === false) throw new ServiceError('UNAUTHORIZED', 'Your Google email address is not verified')

        const { name, picture, email_verified } = googlePayload
        const email = googlePayload.email.toLowerCase()

        const existingUser = await this.getUserByEmail(email)

        if (existingUser) {
            const { token } = await this.generateUserToken({ id: existingUser.id })
            return { id: existingUser.id, token }
        }

        const userInsertResult = await db.insert(usersTable).values({
            email,
            fullName: (name ?? email).slice(0, 80),
            profileImageUrl: picture,
            emailVerified: email_verified ?? false,
        }).returning({ id: usersTable.id })

        if (!userInsertResult || userInsertResult.length === 0 || !userInsertResult[0]?.id) throw new Error(`something went wrong while creating a user`)

        const userId = userInsertResult[0].id
        const { token } = await this.generateUserToken({ id: userId })

        return { id: userId, token }
    }

    public async verifyAndDecodeUserToken(token: string) {
        const { id } = await this.verifyUserToken(token)
        return { id }
    }

}

export default UserService
