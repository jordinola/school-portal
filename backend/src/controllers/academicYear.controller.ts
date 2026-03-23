import { Request, Response, NextFunction } from 'express';
import * as academicYearService from '../services/academicYear.service';

export async function getAll(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const years = await academicYearService.findAll();
    res.json({ data: years });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getCurrent(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const year = await academicYearService.findCurrent();
    if (!year) {
      res.status(404).json({ error: 'No current academic year found' });
      return;
    }
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const year = await academicYearService.findById(id);
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const year = await academicYearService.create(
      req.body as academicYearService.CreateAcademicYearInput,
    );
    res.status(201).json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function updateAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const year = await academicYearService.update(
      id,
      req.body as academicYearService.UpdateAcademicYearInput,
    );
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function deleteAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await academicYearService.remove(id);
    res.status(204).send();
  } catch (error: unknown) {
    next(error);
  }
}

export async function getActivatePreflight(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await academicYearService.activatePreflight(id);
    res.json({ data });
  } catch (error: unknown) { next(error); }
}

export async function activateAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const year = await academicYearService.activate(id);
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getTermsByYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    // Verify year exists first
    await academicYearService.findById(id);
    const terms = await academicYearService.findTermsByYear(id);
    res.json({ data: terms });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createTermForYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const term = await academicYearService.createTermForYear(
      id,
      req.body as academicYearService.CreateTermForYearInput,
    );
    res.status(201).json({ data: term });
  } catch (error: unknown) {
    next(error);
  }
}

export async function updateTermForYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const termId = parseInt(req.params['termId'] as string, 10);
    const term = await academicYearService.updateTerm(
      termId,
      id,
      req.body as academicYearService.UpdateTermInput,
    );
    res.json({ data: term });
  } catch (error: unknown) {
    next(error);
  }
}

export async function deleteTermForYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const termId = parseInt(req.params['termId'] as string, 10);
    await academicYearService.removeTerm(termId);
    res.status(204).send();
  } catch (error: unknown) {
    next(error);
  }
}
