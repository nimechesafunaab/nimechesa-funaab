import type { Department } from "@/types/site";

// DRAFT: replace the email, library URL and about text with the association's own.
export const department: Department = {
  association: "NiMechESa FUNAAB",
  department: "Department of Mechanical Engineering",
  college: "College of Engineering",
  university: "Federal University of Agriculture, Abeokuta",
  address: "Department of Mechanical Engineering, College of Engineering, FUNAAB, Abeokuta, Ogun State, Nigeria",
  email: "nimechesa.funaab@example.com", // placeholder (example.com is reserved for examples)
  libraryUrl: "https://library.example.com", // placeholder until the department library site's address is known
  excoSession: "2025/2026",
  about: {
    department: [
      "The Department of Mechanical Engineering trains engineers to design, build and maintain the machines and energy systems that industry and agriculture depend on.",
      "Teaching runs from engineering mechanics, strength of materials and fluid mechanics through thermodynamics, machine design and production, and ends with a final-year project carried out under a lecturer's supervision.",
    ],
    association: [
      "NiMechESa FUNAAB is the student association of the department. It represents mechanical engineering students, organises academic and social events, and connects students with lecturers and alumni.",
      "The association's executives are elected for each academic session. This site is its home: news, people, projects and the MechLab sandboxes in one place.",
    ],
  },
};
