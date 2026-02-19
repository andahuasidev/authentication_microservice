import type { Request, Response, NextFunction } from 'express';
import { appService } from '../services/app.service';

export const AppsController = {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const app = await appService.registerApp(req.body);
      res.status(201).json({
        data: app,
        notice: 'Store clientSecret securely – it will not be shown again.',
      });
    } catch (err) {
      next(err);
    }
  },

  async authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tokens = await appService.authenticateApp(req.body.clientId, req.body.clientSecret);
      res.json({ data: tokens });
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const apps = await appService.listApps();
      res.json({ data: apps });
    } catch (err) {
      next(err);
    }
  },

  async deactivate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await appService.deactivateApp(req.params['id'] as string);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },

  async rotateSecret(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await appService.rotateSecret(req.params['id'] as string);
      res.json({
        data: result,
        notice: 'Store the new clientSecret securely – it will not be shown again.',
      });
    } catch (err) {
      next(err);
    }
  },
};
