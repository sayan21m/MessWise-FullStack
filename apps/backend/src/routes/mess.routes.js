import { Router } from "express";
import {
  createMessController,
  getAllMessController,
  getMessByIdController,
  sendInvitationController,
  getPendingInvitationsController,
  acceptInvitationController,
} from "../controllers/mess.controller.js";
import {
  getMessMembersController,
  removeMessMemberController,
  updateMemberRoleController,
} from "../controllers/members.controller.js";
import { authenticate } from "../middleware/authenticate.middleware.js";
import { validate, validateParams } from "../middleware/validate.middleware.js";
import {
  createMessSchema,
  getMessByIdSchema,
  sendInvitationSchema,
  acceptInvitationSchema,
  messMemberParamsSchema,
  messMemberUserParamsSchema,
  updateMemberRoleSchema,
} from "../validators/mess.validator.js";

const router = Router();

router.post("/", authenticate, validate(createMessSchema), createMessController);

router.get("/", authenticate, getAllMessController);

router.get("/invitations", authenticate, getPendingInvitationsController);

router.post(
  "/accept-invitation",
  authenticate,
  validate(acceptInvitationSchema),
  acceptInvitationController
);

router.post(
  "/:mess_id/invitations",
  authenticate,
  validate(sendInvitationSchema),
  sendInvitationController
);

router.get(
  "/:mess_id/members",
  authenticate,
  validateParams(messMemberParamsSchema),
  getMessMembersController
);

router.patch(
  "/:mess_id/members/:member_user_id",
  authenticate,
  validateParams(messMemberUserParamsSchema),
  validate(updateMemberRoleSchema),
  updateMemberRoleController
);

router.delete(
  "/:mess_id/members/:member_user_id",
  authenticate,
  validateParams(messMemberUserParamsSchema),
  removeMessMemberController
);

router.get("/:mess_id", authenticate, validateParams(getMessByIdSchema), getMessByIdController);

export default router;
