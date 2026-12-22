import { getMonthlySummary } from "../services/summary.service.js";

export async function getMonthlySummaryController(req, res) {
  try {
    const user_id = req.user.user_id;
    const mess_id = req.params.mess_id;
    const summary = await getMonthlySummary(user_id, mess_id, req.query.month);

    return res.status(200).json({
      success: true,
      message: "Monthly summary fetched successfully",
      data: summary,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
}
