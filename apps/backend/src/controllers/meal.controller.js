import {
  createMealRecord,
  getMealRecord,
  getMealRecordById,
  updateMealRecord,
  deleteMealRecord,
  getTotalMealCount,
  getMealRate,
} from "../services/meal.service.js";

function sendError(res, error) {
  return res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || "Internal server error",
  });
}

export async function createMealRecordController(req, res) {
  try {
    const user_id = req.user.user_id;
    const mess_id = req.params.mess_id;
    const { record_date, meal_count, user_id: target_user_id } = req.body;

    const record = await createMealRecord(
      user_id,
      mess_id,
      record_date,
      meal_count,
      target_user_id
    );

    return res.status(201).json({
      success: true,
      message: "Meal record created successfully",
      data: record,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function getMealRecordController(req, res) {
  try {
    const user_id = req.user.user_id;
    const mess_id = req.params.mess_id;
    const records = await getMealRecord(user_id, mess_id);

    return res.status(200).json({
      success: true,
      message: "Meal records fetched successfully",
      data: records,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function getTotalMealCountController(req, res) {
  try {
    const user_id = req.user.user_id;
    const mess_id = req.params.mess_id;
    const total = await getTotalMealCount(user_id, mess_id, req.query.month);

    return res.status(200).json({
      success: true,
      message: "Total meal count fetched successfully",
      data: total,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function getMealRateController(req, res) {
  try {
    const user_id = req.user.user_id;
    const mess_id = req.params.mess_id;
    const rate = await getMealRate(user_id, mess_id, req.query.month);

    return res.status(200).json({
      success: true,
      message: "Meal rate fetched successfully",
      data: rate,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function getMealRecordByIdController(req, res) {
  try {
    const user_id = req.user.user_id;
    const { mess_id, meal_id } = req.params;
    const record = await getMealRecordById(user_id, mess_id, meal_id);

    return res.status(200).json({
      success: true,
      message: "Meal record fetched successfully",
      data: record,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function updateMealRecordController(req, res) {
  try {
    const user_id = req.user.user_id;
    const { mess_id, meal_id } = req.params;
    const record = await updateMealRecord(user_id, mess_id, meal_id, req.body);

    return res.status(200).json({
      success: true,
      message: "Meal record updated successfully",
      data: record,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function deleteMealRecordController(req, res) {
  try {
    const user_id = req.user.user_id;
    const { mess_id, meal_id } = req.params;
    const record = await deleteMealRecord(user_id, mess_id, meal_id);

    return res.status(200).json({
      success: true,
      message: "Meal record deleted successfully",
      data: record,
    });
  } catch (error) {
    return sendError(res, error);
  }
}
