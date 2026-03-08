import { Request, Response, NextFunction } from 'express';
import * as departmentService from '../services/department.service';

export async function getAll(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const departments = await departmentService.findAll();
    res.json({ data: departments });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const department = await departmentService.findById(id);
    if (!department) {
      res.status(404).json({ error: 'Department not found' });
      return;
    }
    res.json({ data: department });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const department = await departmentService.create(
      req.body as departmentService.CreateDepartmentInput,
    );
    res.status(201).json({ data: department });
  } catch (error: unknown) {
    next(error);
  }
}

export async function updateDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const department = await departmentService.update(
      id,
      req.body as departmentService.UpdateDepartmentInput,
    );
    res.json({ data: department });
  } catch (error: unknown) {
    next(error);
  }
}

export async function deleteDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await departmentService.remove(id);
    res.json({ message: 'Deleted successfully' });
  } catch (error: unknown) {
    next(error);
  }
}
