/**
 * @swagger
 * tags:
 *   name: Technician Verification
 *   description: Endpoints for managing technician verification
 */

/**
 * @swagger
 * /verification/submit:
 *   post:
 *     tags: [Technician Verification]
 *     summary: Submit technician verification documents
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               about:
 *                 type: string
 *                 description: About yourself
 *               idDocument:
 *                 type: string
 *                 format: binary
 *               photo:
 *                 type: string
 *                 format: binary
 *               licenseDocument:
 *                 type: string
 *                 format: binary
 *               certificates:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       201:
 *         description: Verification submitted successfully
 *       400:
 *         description: Bad request / Validation error
 */

/**
 * @swagger
 * /verification/my-status:
 *   get:
 *     tags: [Technician Verification]
 *     summary: Get current technician verification status
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Returns the latest status
 */

/**
 * @swagger
 * /verification/admin/all:
 *   get:
 *     tags: [Technician Verification]
 *     summary: Admin - List all verification submissions
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected]
 *     responses:
 *       200:
 *         description: List of submissions
 */

/**
 * @swagger
 * /verification/admin/{id}/approve:
 *   patch:
 *     tags: [Technician Verification]
 *     summary: Admin approves a submission
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Technician approved
 */

/**
 * @swagger
 * /verification/admin/{id}/reject:
 *   patch:
 *     tags: [Technician Verification]
 *     summary: Admin rejects a submission
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Technician rejected
 */
