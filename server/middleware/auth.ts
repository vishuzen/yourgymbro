import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "gymbro-super-secret-jwt-key-2026-change-in-prod";

export interface AuthenticatedUserPayload {
  id: string;
  email: string;
  name?: string;
  role: "USER" | "ADMIN";
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUserPayload;
}

/**
 * Middleware to verify JWT token from Authorization header (Bearer <token>)
 */
export function verifyToken(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Access denied. No authentication token provided." });
    return;
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthenticatedUserPayload;
    req.user = decoded;
    next();
  } catch (err: any) {
    if (err.name === "TokenExpiredError") {
      res.status(401).json({ error: "Session expired. Please log in again." });
      return;
    }
    res.status(401).json({ error: "Invalid authentication token." });
  }
}

/**
 * Middleware to enforce ADMIN role
 */
export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== "ADMIN") {
    res.status(403).json({ error: "Forbidden. Administrator privileges required." });
    return;
  }
  next();
}

/**
 * Helper to generate JWT token for a user
 */
export function generateToken(user: AuthenticatedUserPayload): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "30d" } // 30 Days expiration for mobile convenience
  );
}

