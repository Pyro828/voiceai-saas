import { Request, Response, NextFunction } from 'express';

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  // Auth temporär deaktiviert für lokales Testing
  next();
}