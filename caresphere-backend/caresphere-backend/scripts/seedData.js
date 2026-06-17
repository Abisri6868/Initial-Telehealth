// scripts/seedData.js — Seed the database with sample doctors and patients in the unified User collection
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const connectDB = require("../config/db");
const User = require("../models/User");

const sampleUsers = [
  // ── Doctors ──────────────────────────────────────────
  {
    firstName: "Arjun",
    lastName: "Mehta",
    email: "dr.arjun.mehta@caresphere.com",
    password: "Doctor@1234",
    phone: "+91-98765-43210",
    role: "doctor",
    specialty: "Cardiology",
    licenseNumber: "MH-CARD-2019-001",
    yearsOfExperience: 12,
    gender: "male",
    address: {
      city: "Mumbai",
      state: "Maharashtra",
      country: "India"
    }
  },
  {
    firstName: "Priya",
    lastName: "Nair",
    email: "dr.priya.nair@caresphere.com",
    password: "Doctor@1234",
    phone: "+91-97654-32109",
    role: "doctor",
    specialty: "Dermatology",
    licenseNumber: "KL-DERM-2020-002",
    yearsOfExperience: 8,
    gender: "female",
    address: {
      city: "Mumbai",
      state: "Maharashtra",
      country: "India"
    }
  },
  {
    firstName: "Ravi",
    lastName: "Shankar",
    email: "dr.ravi.shankar@caresphere.com",
    password: "Doctor@1234",
    phone: "+91-96543-21098",
    role: "doctor",
    specialty: "General Medicine",
    licenseNumber: "TN-GM-2017-003",
    yearsOfExperience: 15,
    gender: "male",
    address: {
      city: "Mumbai",
      state: "Maharashtra",
      country: "India"
    }
  },
  // ── Patients ─────────────────────────────────────────
  {
    firstName: "Aisha",
    lastName: "Khan",
    email: "aisha.khan@example.com",
    password: "Patient@1234",
    phone: "+91-95432-10987",
    role: "patient",
    dateOfBirth: new Date("1990-05-15"),
    gender: "female",
    bloodGroup: "B+",
    allergies: ["Penicillin", "Dust"],
    chronicConditions: ["Hypertension"],
    address: {
      city: "Mumbai",
      state: "Maharashtra",
      country: "India"
    }
  },
  {
    firstName: "Rahul",
    lastName: "Desai",
    email: "rahul.desai@example.com",
    password: "Patient@1234",
    phone: "+91-94321-09876",
    role: "patient",
    dateOfBirth: new Date("1985-11-22"),
    gender: "male",
    bloodGroup: "O+",
    allergies: [],
    chronicConditions: ["Type 2 Diabetes"],
    address: {
      city: "Pune",
      state: "Maharashtra",
      country: "India"
    }
  }
];

const seed = async () => {
  try {
    await connectDB();

    // Clear existing users
    await User.deleteMany({});
    console.log("🗑️  Cleared existing users from User collection.");

    // Create new users
    // Note: User.create will run pre-save hooks (like bcrypt password hashing)
    const users = await User.create(sampleUsers);

    const seededDoctors = users.filter((u) => u.role === "doctor");
    const seededPatients = users.filter((u) => u.role === "patient");

    console.log(`✅ Seeded ${seededDoctors.length} doctors and ${seededPatients.length} patients in the User collection.`);
    console.log("\n📋 Login credentials:");
    console.log("  Doctors  — password: Doctor@1234");
    seededDoctors.forEach((d) => console.log(`    ${d.email}`));
    console.log("  Patients — password: Patient@1234");
    seededPatients.forEach((p) => console.log(`    ${p.email}`));

    process.exit(0);
  } catch (err) {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  }
};

seed();
