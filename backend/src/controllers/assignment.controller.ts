import { Request, Response, NextFunction } from 'express';
import * as assignmentService from '../services/assignment.service';

export async function getClassAssignments(req: Request, res: Response, next: NextFunction) {
  try {
    const classId = Number(req.params['classId']);
    const data = await assignmentService.getClassAssignments(classId);
    res.json({ data });
  } catch (error) { next(error); }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const assignmentId = Number(req.params['id']);
    const data = await assignmentService.getById(assignmentId);
    res.json({ data });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message === 'Assignment not found') {
      res.status(404).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const classId = Number(req.params['classId']);
    const { title, description, assignmentType, classSessionId, dueDate } =
      req.body as {
        title: string;
        description?: string;
        assignmentType?: string;
        classSessionId?: number;
        dueDate?: string;
      };

    if (!title) {
      res.status(400).json({ error: 'title is required' });
      return;
    }

    const data = await assignmentService.create(classId, {
      title,
      description,
      assignmentType,
      classSessionId,
      dueDate,
    });
    res.status(201).json({ data, message: 'Assignment created successfully' });
  } catch (error) { next(error); }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const assignmentId = Number(req.params['id']);
    const { title, description, totalPoints, weightPercentage, dueDate } =
      req.body as Partial<{
        title: string;
        description: string;
        totalPoints: number;
        weightPercentage: number;
        dueDate: string;
      }>;

    const data = await assignmentService.update(assignmentId, {
      title,
      description,
      totalPoints,
      weightPercentage,
      dueDate,
    });
    res.json({ data, message: 'Assignment updated successfully' });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message === 'Assignment not found') {
      res.status(404).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const assignmentId = Number(req.params['id']);
    await assignmentService.remove(assignmentId);
    res.json({ message: 'Assignment deleted successfully' });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message === 'Assignment not found') {
      res.status(404).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function linkMaterial(req: Request, res: Response, next: NextFunction) {
  try {
    const assignmentId = Number(req.params['id']);
    const { materialId, isRequired } = req.body as {
      materialId: number;
      isRequired?: boolean;
    };

    if (!materialId) {
      res.status(400).json({ error: 'materialId is required' });
      return;
    }

    const data = await assignmentService.linkMaterial(assignmentId, Number(materialId), isRequired);
    res.json({ data, message: 'Material linked to assignment successfully' });
  } catch (error) { next(error); }
}

export async function getAssignmentGrades(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const assignmentId = Number(req.params['id']);
    const data = await assignmentService.getAssignmentGrades(assignmentId);
    res.json({ data });
  } catch (error) {
    next(error);
  }
}
