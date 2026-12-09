import { Router } from "express";
import { authorize } from "../../middleware/authorize";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/errorHandler";
import { uploadExamImages } from "../../middleware/upload";
import { asyncHandler } from "../../utils/errors";
import { examCreateSchema, examUpdateSchema, imageMetaSchema, reportSchema, reportTemplateSchema } from "@vet/shared";
import {
  findStoredIdempotency,
  getIdempotencyKey,
  storeIdempotency,
} from "../../services/idempotency";
import { streamExamPdf } from "../../services/pdfReport";
import * as reportService from "./reportService";
import * as service from "./service";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await service.list(req.user!.companyId, req.query as never));
  })
);

router.get(
  "/by-pet/:petId/timeline",
  asyncHandler(async (req, res) => {
    res.json(await service.timelineByPet(req.params.petId, req.user!.companyId));
  })
);

router.post(
  "/",
  authorize("admin", "tecnico"),
  validate(examCreateSchema),
  asyncHandler(async (req, res) => {
    const key = getIdempotencyKey(req.header("Idempotency-Key"));
    if (key) {
      const stored = await findStoredIdempotency(req.user!.id, key);
      if (stored) return res.status(stored.statusCode).json(stored.response);
    }
    const exam = await service.create(req.body, { id: req.user!.id, companyId: req.user!.companyId });
    if (key) {
      await storeIdempotency({
        userId: req.user!.id,
        key,
        method: req.method,
        path: req.originalUrl,
        statusCode: 201,
        response: exam,
      });
    }
    res.status(201).json(exam);
  })
);

router.get(
  "/report/templates",
  asyncHandler(async (req, res) => {
    res.json(await reportService.listReportTemplates(req.user!.companyId));
  })
);

router.post(
  "/report/templates",
  authorize("admin", "veterinario"),
  validate(reportTemplateSchema),
  asyncHandler(async (req, res) => {
    const template = await reportService.createReportTemplate(req.body, {
      id: req.user!.id,
      companyId: req.user!.companyId,
    });
    res.status(201).json(template);
  })
);

router.patch(
  "/:id/report",
  authorize("admin", "veterinario"),
  validate(reportSchema),
  asyncHandler(async (req, res) => {
    res.json(
      await reportService.saveReport(req.params.id, req.body, {
        id: req.user!.id,
        companyId: req.user!.companyId,
      })
    );
  })
);

router.get(
  "/:id/pdf",
  asyncHandler(async (req, res) => {
    await streamExamPdf(res, req.params.id);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await service.get(req.params.id));
  })
);

router.patch(
  "/:id",
  authorize("admin", "tecnico"),
  validate(examUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(
      await service.update(req.params.id, req.body, {
        id: req.user!.id,
        companyId: req.user!.companyId,
      })
    );
  })
);

router.post(
  "/:id/images",
  authorize("admin", "tecnico"),
  uploadExamImages.array("files", 10),
  asyncHandler(async (req, res) => {
    const key = getIdempotencyKey(req.header("Idempotency-Key"));
    if (key) {
      const stored = await findStoredIdempotency(req.user!.id, key);
      if (stored) return res.status(stored.statusCode).json(stored.response);
    }
    const files = (req.files ?? []) as Express.Multer.File[];
    const images = await service.addImages(req.params.id, files, {
      id: req.user!.id,
      companyId: req.user!.companyId,
    });
    if (key) {
      await storeIdempotency({
        userId: req.user!.id,
        key,
        method: req.method,
        path: req.originalUrl,
        statusCode: 201,
        response: images,
      });
    }
    res.status(201).json(images);
  })
);

router.get(
  "/:id/images",
  asyncHandler(async (req, res) => {
    res.json(await service.listImages(req.params.id));
  })
);

router.get(
  "/:id/images/:imageId/dicom",
  asyncHandler(async (req, res) => {
    const { image, buffer } = await service.getDicomImage(req.params.id, req.params.imageId);
    res.setHeader("Content-Type", image.mimeType || "application/dicom");
    res.setHeader("Content-Disposition", `inline; filename="${image.originalFilename}"`);
    res.send(buffer);
  })
);

router.patch(
  "/images/:id",
  authorize("admin", "tecnico"),
  validate(imageMetaSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.updateImageMeta(req.params.id, req.body, {
      id: req.user!.id,
      companyId: req.user!.companyId,
    }));
  })
);

router.delete(
  "/images/:id",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.softDeleteImage(req.params.id, {
      id: req.user!.id,
      companyId: req.user!.companyId,
    }));
  })
);

export default router;
