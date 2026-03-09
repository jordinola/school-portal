/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as authService from '../services/auth.service';

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.registerUser(req.body as authService.RegisterInput);
    res.status(201).json({ data: result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('already exists')) {
      res.status(409).json({ error: message });
    } else if (message.includes('not found')) {
      res.status(400).json({ error: message });
    } else {
      next(error);
    }
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.loginUser(req.body as authService.LoginInput);
    res.json({ data: result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message === 'Invalid credentials') {
      res.status(401).json({ error: 'Invalid credentials' });
    } else {
      next(error);
    }
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  // JWT is stateless; client clears the token
  res.json({ message: 'Logged out successfully' });
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await authService.getCurrentUser(req.user!.userId);
    res.json({ data: user });
  } catch (error: unknown) {
    next(error);
  }
}
