import { NextFunction, Request, Response } from "express";
import { MessageResponse } from "../responses/Message.response";
import { AuthenticatedRequest } from "../interfaces/authenticated_request.interface";

export const authorizeRoles = (allowedRoles: string[]) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        const user = (req as AuthenticatedRequest).user;
        if (!user || !allowedRoles.includes(user.role)) {
            res.status(403).json(MessageResponse.Forbidden);
            return;
        }

        next();
    };
}
