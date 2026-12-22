import bcrypt from "bcryptjs";
import { prisma } from "./db";

async function main() {
  console.log("Checking default admin account...");

  const adminEmail = "admin@yourgymbro.com";
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash("Admin123!", 10);
    const adminUser = await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        name: "GymBro Admin",
        role: "ADMIN",
        profile: {
          create: {
            height: 180,
            weight: 80,
            heightUnit: "cm",
            weightUnit: "kg",
            fitnessGoal: "Strength",
            gender: "Male",
            coachName: "Admin AI",
            isCompleted: true,
          },
        },
      },
    });
    console.log(`Default administrator account created: ${adminUser.email} (Password: Admin123!)`);
  } else {
    console.log("Admin account already exists.");
  }
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

