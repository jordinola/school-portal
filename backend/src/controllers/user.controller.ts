/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as userService from '../services/user.service';

export async function getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await userService.getUserProfile(req.user!.userId);
    res.json({ data: user });
  } catch (error: unknown) {
    next(error);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await userService.updateUserProfile(
      req.user!.userId,
      req.body as userService.UpdateProfileInput,
    );
    res.json({ data: user });
  } catch (error: unknown) {
    next(error);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await userService.changePassword(
      req.user!.userId,
      req.body as userService.ChangePasswordInput,
    );
    res.json({ message: 'Password changed successfully' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message === 'Current password is incorrect') {
      res.status(400).json({ error: message });
    } else {
      next(error);
    }
  }
}
