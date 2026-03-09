import { Request, Response, NextFunction } from 'express';
import * as courseService from '../services/course.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filters: courseService.CourseFilters = {
      status: req.query['status'] as string | undefined,
      department: req.query['department'] as string | undefined,
    };
    const courses = await courseService.findAll(filters);
    res.json({ data: courses });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const course = await courseService.findById(id);
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    res.json({ data: course });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const course = await courseService.create(
      req.body as courseService.CreateCourseInput,
    );
    res.status(201).json({ data: course });
  } catch (error: unknown) {
    next(error);
  }
}

export async function updateCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const course = await courseService.update(
      id,
      req.body as courseService.UpdateCourseInput,
    );
    res.json({ data: course });
  } catch (error: unknown) {
    next(error);
  }
}

export async function deleteCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await courseService.remove(id);
    res.json({ message: 'Deleted successfully' });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getByDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dept = req.params['dept'] as string;
    const courses = await courseService.findByDepartment(dept);
    res.json({ data: courses });
  } catch (error: unknown) {
    next(error);
  }
}
