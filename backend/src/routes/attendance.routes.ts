import { Router, IRouter } from 'express';
import * as attendanceController from '../controllers/attendance.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

/**
 * @swagger
 * /api/attendance:
 *   post:
 *     tags: [Attendance]
 *     summary: Mark attendance for a single student (Teacher or Administrator)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MarkAttendanceRequest'
 *     responses:
 *       201:
 *         description: Attendance recorded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AttendanceRecord'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden — Teacher or Administrator role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Mark attendance (Teacher/Admin only)
router.post('/', authenticate, authorize('Teacher', 'Administrator'), attendanceController.mark);

/**
 * @swagger
 * /api/attendance/bulk:
 *   post:
 *     tags: [Attendance]
 *     summary: Bulk mark attendance for an entire class on a given date (Teacher or Administrator)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BulkAttendanceRequest'
 *     responses:
 *       201:
 *         description: Bulk attendance recorded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 count:
 *                   type: integer
 *                   description: Number of records created or updated
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden — Teacher or Administrator role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/bulk',
  authenticate,
  authorize('Teacher', 'Administrator'),
  attendanceController.bulkMark
);

// Static routes before dynamic /:id patterns

/**
 * @swagger
 * /api/attendance/class/{classId}/date/{date}:
 *   get:
 *     tags: [Attendance]
 *     summary: Get all attendance records for a class on a specific date
 *     parameters:
 *       - in: path
 *         name: classId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Class ID
 *       - in: path
 *         name: date
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *         description: Date in YYYY-MM-DD format
 *     responses:
 *       200:
 *         description: Attendance records for the class on that date
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/AttendanceRecord'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/class/:classId/date/:date', authenticate, attendanceController.getByClassAndDate);

/**
 * @swagger
 * /api/attendance/student/{studentId}:
 *   get:
 *     tags: [Attendance]
 *     summary: Get all attendance records for a student
 *     parameters:
 *       - in: path
 *         name: studentId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Student ID
 *     responses:
 *       200:
 *         description: Attendance records for the student
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/AttendanceRecord'
 *       404:
 *         description: Student not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/student/:studentId', authenticate, attendanceController.getStudentAttendance);

/**
 * @swagger
 * /api/attendance/reports/class/{classId}:
 *   get:
 *     tags: [Attendance]
 *     summary: Get an attendance summary report for a class
 *     parameters:
 *       - in: path
 *         name: classId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Class ID
 *     responses:
 *       200:
 *         description: Attendance report with totals and percentages per student
 *       404:
 *         description: Class not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/reports/class/:classId', authenticate, attendanceController.getClassReport);

/**
 * @swagger
 * /api/attendance/reports/student/{studentId}/term/{termId}:
 *   get:
 *     tags: [Attendance]
 *     summary: Get a student's attendance report for a specific term
 *     parameters:
 *       - in: path
 *         name: studentId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Student ID
 *       - in: path
 *         name: termId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Term ID
 *     responses:
 *       200:
 *         description: Attendance report for the student in the given term
 *       404:
 *         description: Student or term not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/reports/student/:studentId/term/:termId',
  authenticate,
  attendanceController.getStudentTermReport
);

/**
 * @swagger
 * /api/attendance/{id}:
 *   put:
 *     tags: [Attendance]
 *     summary: Update a single attendance record (Teacher or Administrator)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Attendance record ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [Present, Absent, Late, Excused]
 *               notes:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Attendance record updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AttendanceRecord'
 *       403:
 *         description: Forbidden — Teacher or Administrator role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Attendance record not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Update a single record
router.put('/:id', authenticate, authorize('Teacher', 'Administrator'), attendanceController.update);

export default router;
