import prisma from "../config/db.js";

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function getMessMember(user_id, mess_id) {
    const user = await prisma.user.findUnique({
        where: {
            user_id,
        },
    });

    if (!user) {
        throw createError("User not found", 404);
    }

    const mess = await prisma.mess.findUnique({
        where: {
            mess_id,
        },
    });

    if (!mess) {
        throw createError("Mess not found", 404);
    }

    const membership = await prisma.messMembership.findUnique({
        where: {
            user_id_mess_id: {
                user_id,
                mess_id,
            },
        },
    });

    if (!membership) {
        throw createError("Unauthorized access", 403);
    }

    return await prisma.messMembership.findMany({
        where: {
            mess_id,
        },
        include: {
            user: {
                select: {
                    user_id: true,
                    first_name: true,
                    last_name: true,
                    mail: true,
                },
            },
        },
    });
}

export async function removeMessMember(user_id, member_user_id, mess_id) {
    if (user_id === member_user_id) {
        throw createError("Invalid user id", 403);
    }

    const membership = await prisma.messMembership.findUnique({
        where: {
            user_id_mess_id: {
                user_id,
                mess_id,
            },
        }
    });

    const targetMembership = await prisma.messMembership.findUnique({
        where: {
            user_id_mess_id: {
                user_id: member_user_id,
                mess_id,
            },
        }
    });

    if (!targetMembership) {
        throw createError("Selected user is not a member of this mess", 404);
    }

    if (!membership || membership.role !== "ADMIN") {
        throw createError("Unauthorized access", 403);
    }

    if (targetMembership.role === "ADMIN") {
        const admin_count = await prisma.messMembership.count({
            where: {
                mess_id,
                role: "ADMIN",
            },
        });
    
        if (admin_count <= 1) {
            throw createError("Cannot remove the last admin", 403);
        }
    }

    return await prisma.messMembership.delete({
        where: {
            user_id_mess_id: {
                user_id: member_user_id,
                mess_id,
            },
        }
    });
}

export async function updateMemberRole(user_id, member_user_id, mess_id, role) {
    if (user_id === member_user_id) {
        throw createError("Invalid user id", 403);
    }

    const member = await prisma.user.findUnique({
        where: {
            user_id: member_user_id,
        },
    });

    if (!member) {
        throw createError("Targer user not found", 404);
    }

    const membership = await prisma.messMembership.findUnique({
        where: {
            user_id_mess_id: {
                user_id,
                mess_id,
            },
        }
    });

    const targetMembership = await prisma.messMembership.findUnique({
        where: {
            user_id_mess_id: {
                user_id: member_user_id,
                mess_id,
            },
        }
    });

    if (!targetMembership) {
        throw createError("Selected user is not a member of this mess", 404);
    }

    if (!membership || membership.role !== "ADMIN") {
        throw createError("Unauthorized access", 403);
    }

    if (targetMembership.role === "ADMIN" && role === "MEMBER") {
        const admin_count = await prisma.messMembership.count({
            where: {
                mess_id,
                role: "ADMIN",
            },
        });
    
        if (admin_count <= 1) {
            throw createError("Cannot change the last admin role", 403);
        }
    }

    const messMembership = await prisma.messMembership.update({
        where: {
            user_id_mess_id: {
                user_id: member_user_id,
                mess_id,
            },
        }, 
        data: {
            role
        },
    });

    return messMembership;
}