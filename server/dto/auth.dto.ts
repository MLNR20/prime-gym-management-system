// src/dto/auth.dto.ts
import { LoginResult } from "../repository/services/authService";

export interface LoginRequestDto {
  username: string;
  password: string;
}

// The tokens travel in httpOnly cookies, never in the response body.
export interface LoginSuccessResponseDto {
  first_name: string;
  last_name: string;
}

export interface LoginErrorResponseDto {
  error: string;
  reason?: "account_deactivated" | "otp_pending" | "approval_pending" | "approval_rejected";
}

// Built field by field so the password hash can never be sent back.
export interface RegisterResponseDto {
  first_name: string;
  last_name: string;
  username: string;
  email: string;
}

export function toRegisterResponseDto(admin: RegisterResponseDto): RegisterResponseDto {
  const { first_name, last_name, username, email } = admin;
  return { first_name, last_name, username, email };
}

export type LoginResponseDto = LoginSuccessResponseDto | LoginErrorResponseDto;

export function toLoginResponseDto(result: LoginResult): { statusCode: number; body: LoginResponseDto } {
  switch (result.status) {
    case "success":
      return { statusCode: 200, body: { first_name: result.admin.first_name, last_name: result.admin.last_name } };
    case "account_deactivated":
      return {
        statusCode: 403,
        body: {
          error: "Your account has been deactivated. Please contact an administrator.",
          reason: "account_deactivated",
        },
      };
    case "otp_pending":
      return {
        statusCode: 403,
        body: {
          error: "Please verify your email using the code we sent you before logging in.",
          reason: "otp_pending",
        },
      };
    case "approval_pending":
      return {
        statusCode: 403,
        body: { error: "Your account is awaiting admin approval.", reason: "approval_pending" },
      };
    case "approval_rejected":
      return {
        statusCode: 403,
        body: {
          error: "Your account request was rejected. Please contact an administrator.",
          reason: "approval_rejected",
        },
      };
    default:
      return { statusCode: 401, body: { error: "Invalid credentials" } };
  }
}
