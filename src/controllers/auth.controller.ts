import type { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { tokenService } from '../services/token.service';

export const AuthController = {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await authService.registerUser(req.body);
      res.status(201).json({ data: user });
    } catch (err) {
      next(err);
    }
  },

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tokens = await authService.loginUser(req.body.email, req.body.password);
      res.json({ data: tokens });
    } catch (err) {
      next(err);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tokens = await tokenService.rotateRefreshToken(req.body.refreshToken);
      res.json({ data: tokens });
    } catch (err) {
      next(err);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      const accessToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
      await authService.logoutUser(req.body.refreshToken, accessToken);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await authService.getUser(req.auth!.sub);
      res.json({ data: user });
    } catch (err) {
      next(err);
    }
  },
};
