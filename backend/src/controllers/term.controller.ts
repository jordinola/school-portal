import { Request, Response, NextFunction } from 'express';
import * as termService from '../services/term.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const academicYearId = req.query['academicYearId']
      ? parseInt(req.query['academicYearId'] as string, 10)
      : undefined;
    const terms = await termService.findAll(academicYearId);
    res.json({ data: terms });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createTerm(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const term = await termService.create(req.body as termService.CreateTermInput);
    res.status(201).json({ data: term });
  } catch (error: unknown) {
    next(error);
  }
}

export async function setCurrentTerm(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const term = await termService.setCurrent(id);
    res.json({ data: term });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message === 'Term not found') {
      res.status(404).json({ error: message });
    } else {
      next(error);
    }
  }
}
