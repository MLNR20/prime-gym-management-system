// middleware/authMiddleware.ts
import { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import admin from "../models/admin"; // your admin/user model
import { RequestWithUser } from "./types/express";
import { AuthRepository } from "../repository/authRepository";
import { JWT_SECRET } from "../config/env";
import { ACCESS_COOKIE } from "../utils/authCookies";


const authRepository = new AuthRepository();

export async function authMiddleware(req: RequestWithUser, res: Response, next: NextFunction) 
{
  try {
    const token = req.cookies?.[ACCESS_COOKIE];
    if (!token) return res.status(401).json({ message: "No token provided" });

    const payload = jwt.verify(token, JWT_SECRET) as { id: string };

    const admin = await authRepository.findById(payload.id);
    // An access token outlives a deactivation, so the account is checked too.
    if (!admin || admin.isDeleted) return res.status(401).json({ message: "Invalid token" });

    // Attach admin info to req
    req.admin = { _id: admin._id!.toString(), first_name: admin.first_name, last_name: admin.last_name };
    next();
  } catch (err) {
    console.error(err);
    return res.status(401).json({ message: "Unauthorized" });
  }
}
