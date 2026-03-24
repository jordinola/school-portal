export type MaterialDeliveryStatus = 'Pending' | 'PartiallyDelivered' | 'Delivered';

export interface ClassMaterial {
  classMaterialId: number;
  classId: number;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface DeliveryGridRow {
  enrollmentId: number;
  studentName: string;
  statuses: Record<number, MaterialDeliveryStatus>;
}

export interface DeliveryGrid {
  materials: ClassMaterial[];
  rows: DeliveryGridRow[];
}

export interface MyMaterialStatus {
  classMaterialId: number;
  materialName: string;
  status: MaterialDeliveryStatus;
}
