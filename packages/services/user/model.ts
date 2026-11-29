import { z } from 'zod'


export const createUserWithEmailAndPasswordInput = z.object({
    fullName: z.string().trim().min(1, 'Full name is required').max(80, 'Full name must be at most 80 characters').describe('Full name of the user'),
    email: z.email().max(255).describe('email address of the user'),
    password: z.string().min(8, 'Password must be at least 8 characters long').max(128).describe('password of the user')
})

export type CreateUserWithEmailAndPasswordInputType = z.infer<typeof createUserWithEmailAndPasswordInput>

export const generateUserTokenPayload = z.object({
    id: z.string().describe('uuid of the user'),
})

export type GenerateUserTokenPayloadType = z.infer<typeof generateUserTokenPayload>

export const signInUserWithEmailAndPasswordInput = z.object({
    email: z.email().describe('email of the user'),
    password: z.string().min(1).max(128).describe('password of the user')
})

export type SignInUserWithEmailAndPasswordInputType = z.infer<typeof signInUserWithEmailAndPasswordInput>

export const loginWithGoogleInput = z.object({
    credential: z.string().describe('Google ID token (JWT) returned by Google Identity Services'),
})

export type LoginWithGoogleInputType = z.infer<typeof loginWithGoogleInput>
