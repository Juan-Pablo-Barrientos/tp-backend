import { NextFunction, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { AuthTokenPayload } from "../interfaces/auth_token_payload.interface";
import { AuthenticatedRequest } from "../interfaces/authenticated_request.interface";
import { MessageResponse } from "../responses/Message.response";

export function authenticateJWT(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Response | void {
  const authHeader = req.headers.authorization;
  // RFC 6750: esquema Bearer + exactamente un token. Los espacios multiples
  // tras el esquema se normalizan (User Story 3 del spec); un termino extra
  // tras el token invalida la credencial.
  const schemeAndToken = authHeader?.split(/\s+/) ?? [];
  if (schemeAndToken.length !== 2 || schemeAndToken[0].toLowerCase() !== "bearer" || !schemeAndToken[1]) {
    return res.status(401).json(MessageResponse.Forbidden);
  }

  const token = schemeAndToken[1];
  const authSecret = process.env.AUTH_SECRET;
  if (!authSecret) {
    return res.status(401).json(MessageResponse.Forbidden);
  }

  try {
    const jwtDecoded = jwt.verify(token, authSecret);
    if (!isAuthTokenPayload(jwtDecoded)) {
      return res.status(401).json(MessageResponse.Forbidden);
    }

    req.user = jwtDecoded;
    next();
  } catch {
    return res.status(401).json(MessageResponse.Forbidden);
  }
}
function isAuthTokenPayload(
  value: string | JwtPayload,
): value is AuthTokenPayload {
  return (
    typeof value !== "string" &&
    typeof value.id_user === "number"
  );
}
