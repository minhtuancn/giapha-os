import { User, AuthToken, Person, Branch, Relationship, CustomEvent } from '@giapha-os/types';
/**
 * Giapha OS API Client
 * Shared client used by web and mobile applications
 */
export declare class GiaphaOSApiClient {
    private client;
    private baseURL;
    constructor(baseURL?: string);
    login(email: string, password: string): Promise<AuthToken>;
    refreshToken(): Promise<AuthToken>;
    logout(): Promise<void>;
    getCurrentUser(): Promise<User>;
    sync(since?: string): Promise<{
        persons: Person[];
        relationships: Relationship[];
        custom_events: CustomEvent[];
        branches: Branch[];
    }>;
    private setTokens;
    private getAccessToken;
    private getRefreshToken;
    private clearTokens;
    private handleUnauthorized;
    private transformError;
}
export declare const apiClient: GiaphaOSApiClient;
//# sourceMappingURL=index.d.ts.map