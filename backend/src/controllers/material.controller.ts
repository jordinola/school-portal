/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as materialService from '../services/material.service';

export async function getClassMaterials(req: Request, res: Response, next: NextFunction) {
  try {
    const classId = Number(req.params['classId']);
    const data = await materialService.getClassMaterials(classId);
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const materialId = Number(req.params['id']);
    const material = await materialService.getById(materialId);

    // Log a View access event asynchronously — do not block the response
    const userId = req.user!.userId;
    materialService
      .logAccess(materialId, userId, 'View', {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'] as string | undefined,
      })
      .catch(() => {
        // Silently ignore access log errors to not degrade the read experience
      });

    res.json({ data: material });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message === 'Material not found') {
      res.status(404).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const {
      classId,
      title,
      description,
      materialType,
      fileUrl,
      fileSizeMb,
      storageProvider,
      thumbnailUrl,
    } = req.body as {
      classId?: number;
      title: string;
      description?: string;
      materialType: string;
      fileUrl: string;
      fileSizeMb?: number;
      storageProvider?: string;
      thumbnailUrl?: string;
    };

    if (!title || !materialType || !fileUrl) {
      res.status(400).json({ error: 'title, materialType, and fileUrl are required' });
      return;
    }

    const uploadedBy = req.user!.userId;

    const material = await materialService.create({
      classId: classId !== undefined ? Number(classId) : undefined,
      title,
      description,
      materialType,
      fileUrl,
      fileSizeMb: fileSizeMb !== undefined ? Number(fileSizeMb) : undefined,
      storageProvider,
      thumbnailUrl,
      uploadedBy,
    });

    res.status(201).json({ data: material, message: 'Material created successfully' });
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const materialId = Number(req.params['id']);
    const { title, description, fileUrl, thumbnailUrl } = req.body as {
      title?: string;
      description?: string;
      fileUrl?: string;
      thumbnailUrl?: string;
    };

    const material = await materialService.update(materialId, {
      title,
      description,
      fileUrl,
      thumbnailUrl,
    });

    res.json({ data: material, message: 'Material updated successfully' });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message === 'Material not found') {
      res.status(404).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const materialId = Number(req.params['id']);
    await materialService.remove(materialId);
    res.json({ message: 'Material archived' });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message === 'Material not found') {
      res.status(404).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function getCategories(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await materialService.getCategories();
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function logAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const materialId = Number(req.params['id']);
    const { accessType } = req.body as { accessType?: 'View' | 'Download' | 'Edit' };

    if (!accessType || !['View', 'Download', 'Edit'].includes(accessType)) {
      res.status(400).json({ error: 'accessType must be one of: View, Download, Edit' });
      return;
    }

    const userId = req.user!.userId;
    const log = await materialService.logAccess(materialId, userId, accessType, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] as string | undefined,
    });

    res.status(201).json({ data: log, message: 'Access logged successfully' });
  } catch (error) {
    next(error);
  }
}
