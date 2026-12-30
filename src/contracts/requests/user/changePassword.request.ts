export interface changePasswordRequest {
    // Opcionales: la identidad sale del JWT. `id`/`userId` solo los usa un
    // Admin para actuar sobre otra cuenta (403 para el resto si no coinciden).
    id?: number;
    userId?: number;
    oldPassword: string;
    newPassword: string;
}