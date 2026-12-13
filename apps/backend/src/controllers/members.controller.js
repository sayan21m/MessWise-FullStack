import {
  getMessMember,
  removeMessMember,
  updateMemberRole,
} from "../services/members.service.js";

export async function getMessMembersController(req, res) {
  try {
    const user_id = req.user.user_id;
    const mess_id = req.params.mess_id;
    const members = await getMessMember(user_id, mess_id);

    return res.status(200).json({
      success: true,
      message: "Mess members fetched successfully",
      data: members,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
}

export async function removeMessMemberController(req, res) {
  try {
    const user_id = req.user.user_id;
    const mess_id = req.params.mess_id;
    const member_user_id = Number(req.params.member_user_id);
    const removedMember = await removeMessMember(user_id, member_user_id, mess_id);

    return res.status(200).json({
      success: true,
      message: "Mess member removed successfully",
      data: removedMember,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
}

export async function updateMemberRoleController(req, res) {
  try {
    const user_id = req.user.user_id;
    const mess_id = req.params.mess_id;
    const member_user_id = Number(req.params.member_user_id);
    const { role } = req.body;
    const updatedMembership = await updateMemberRole(
      user_id,
      member_user_id,
      mess_id,
      role
    );

    return res.status(200).json({
      success: true,
      message: "Member role updated successfully",
      data: updatedMembership,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
}
