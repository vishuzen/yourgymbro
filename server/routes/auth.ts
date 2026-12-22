import { Router, Response } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../db";
import {
  verifyToken,
  generateToken,
  AuthenticatedRequest
} from "../middleware/auth";

export const authRouter = Router();

/**
 * POST /api/auth/register
 * Creates a new user account with hashed password and initial profile
 */
authRouter.post("/register", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { email, password, name, fitnessGoal, height, weight, heightUnit, weightUnit, gender } = req.body;

    // 1. Validation
    if (!email || typeof email !== "string" || !email.includes("@")) {
      res.status(400).json({ error: "A valid email address is required." });
      return;
    }

    if (!password || typeof password !== "string" || password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters long." });
      return;
    }

    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ error: "Name is required." });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 2. Check duplicate email
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      res.status(409).json({ error: "An account with this email address already exists." });
      return;
    }

    // 3. Hash Password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // If first user in database, grant ADMIN role automatically for convenience
    const totalUsers = await prisma.user.count();
    const role = totalUsers === 0 ? "ADMIN" : "USER";

    // 4. Create User and linked Profile in a transaction
    const newUser = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        name: name.trim(),
        role,
        profile: {
          create: {
            height: typeof height === "number" ? height : 175,
            weight: typeof weight === "number" ? weight : 70,
            heightUnit: heightUnit === "inch" ? "inch" : "cm",
            weightUnit: weightUnit === "lbs" ? "lbs" : "kg",
            fitnessGoal: fitnessGoal || "General",
            gender: gender === "Female" ? "Female" : "Male",
            isCompleted: true,
          }
        }
      },
      include: {
        profile: true
      }
    });

    // 5. Generate JWT Token
    const token = generateToken({
      id: newUser.id,
      email: newUser.email,
      role: newUser.role as "USER" | "ADMIN",
    });

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        createdAt: newUser.createdAt.toISOString(),
      },
      profile: newUser.profile
    });
  } catch (error: any) {
    console.error("Registration error:", error);
    res.status(500).json({ error: error.message || "Failed to create user account." });
  }
});

/**
 * POST /api/auth/login
 * Validates credentials and returns JWT token + user profile
 */
authRouter.post("/login", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    // 1. Find user by email
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { profile: true }
    });

    if (!user) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    // 2. Verify password hash
    const isPasswordValid = await bcrypt.compare(String(password), user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    // 3. Issue Token
    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role as "USER" | "ADMIN",
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
      },
      profile: user.profile
    });
  } catch (error: any) {
    console.error("Login error:", error);
    res.status(500).json({ error: error.message || "An error occurred during login." });
  }
});

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's account and profile
 */
authRouter.get("/me", verifyToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { profile: true }
    });

    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
      },
      profile: user.profile
    });
  } catch (error: any) {
    console.error("Fetch me error:", error);
    res.status(500).json({ error: "Failed to fetch user profile." });
  }
});

/**
 * POST /api/auth/logout
 */
authRouter.post("/logout", (_req, res) => {
  res.json({ success: true, message: "Logged out successfully." });
});

/**
 * POST /api/auth/update-password
 */
authRouter.post("/update-password", verifyToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword || newPassword.length < 6) {
      res.status(400).json({ error: "New password must be at least 6 characters." });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }

    const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!isMatch) {
      res.status(400).json({ error: "Current password is incorrect." });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash }
    });

    res.json({ success: true, message: "Password updated successfully." });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to update password." });
  }
});

