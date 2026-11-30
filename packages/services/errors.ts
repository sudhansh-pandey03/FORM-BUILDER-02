export type ServiceErrorCode =
    | 'BAD_REQUEST' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT'
    | 'TOO_MANY_REQUESTS' | 'SERVICE_UNAVAILABLE'

/**
 * An expected, user-facing failure raised by a service.
 * The tRPC layer maps `code` to the matching HTTP status, so callers get a
 * 4xx with a readable message instead of a generic 500.
 */
export class ServiceError extends Error {
    public readonly code: ServiceErrorCode

    constructor(code: ServiceErrorCode, message: string) {
        super(message)
        this.name = 'ServiceError'
        this.code = code
    }
}
