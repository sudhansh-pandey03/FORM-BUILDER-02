import type { CookieOptions, Response, Request } from "express";
import { TRPCContext } from "../context";

import { SESSION_DURATION_SECONDS } from "@repo/services/user";

const isProd = (process.env.NODE_ENV as string) === "production";

const defaultCookieOption: CookieOptions = {
    path: "/",
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    // Matches the JWT expiry, so the cookie and the token it carries expire together.
    maxAge: SESSION_DURATION_SECONDS * 1000,
};

// clearCookie only works when path/sameSite/secure match the options the cookie was set with.
const { maxAge: _maxAge, ...clearCookieOption } = defaultCookieOption;

export function createCookieFactory(res: Response) {
    return function createCookie(
        name: string,
        value: string,
        opts: CookieOptions = defaultCookieOption
    ) {
        res.cookie(name, value, opts)
    }
}

export function getCookieFactory(req: Request) {
    return function getCookie(name: string) {
        return req.cookies?.[name];
    };
}

export function clearCookieFactory(res: Response) {
    return function clearCookie(name: string) {
        res.clearCookie(name, clearCookieOption);
    };
}


// Authentication Cookie

const AUTHENTICATION_COOKIE_NAME = 'authentication-token'

export function setAuthenticationCookie(ctx: TRPCContext, accessToken: string) {
    ctx.createCookie(AUTHENTICATION_COOKIE_NAME, accessToken)
}

export function getAuthenticationCookie(ctx: TRPCContext) {
    return ctx.getCookie(AUTHENTICATION_COOKIE_NAME)
}

export function clearAuthenticationCookie(ctx: TRPCContext) {
    ctx.clearCookie(AUTHENTICATION_COOKIE_NAME)
}
