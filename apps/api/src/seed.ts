import { eq } from "drizzle-orm";
import { db } from "./db/client";
import {
  clinicVeterinarians,
  clinics,
  companies,
  exams,
  pets,
  tutors,
  users,
  veterinarians,
} from "./db/schema";
import { hashPassword } from "./utils/password";
import { retentionDate } from "./utils/retention";

async function main() {
  const existing = await db.select({ id: companies.id }).from(companies).limit(1);
  if (existing.length > 0) {
    console.log("Seed já existe; nenhum dado inserido.");
    return;
  }

  const password = await hashPassword("Senha@1234");

  const [company] = await db
    .insert(companies)
    .values({
      name: "Radiologia Vet Demo",
      cnpj: "00.000.000/0001-00",
      phone: "(11) 0000-0000",
      email: "contato@vetdemo.app",
      active: true,
    })
    .returning();

  await db.insert(users).values([
    {
      companyId: company.id,
      name: "Administrador Demo",
      email: "admin@vet.app",
      passwordHash: password,
      role: "admin",
      mustChangePassword: false,
      active: true,
    },
    {
      companyId: company.id,
      name: "Técnico Demo",
      email: "tecnico@vet.app",
      passwordHash: password,
      role: "tecnico",
      mustChangePassword: false,
      active: true,
    },
    {
      companyId: company.id,
      name: "Veterinário Demo",
      email: "vet@vet.app",
      passwordHash: password,
      role: "veterinario",
      mustChangePassword: false,
      active: true,
    },
  ]);

  const [clinic1] = await db
    .insert(clinics)
    .values({
      companyId: company.id,
      name: "Clínica Centro",
      cnpj: "11.111.111/0001-11",
      phone: "(11) 1111-1111",
      responsible: "Recepção Centro",
      active: true,
    })
    .returning();

  const [clinic2] = await db
    .insert(clinics)
    .values({
      companyId: company.id,
      name: "Clínica Zona Sul",
      cnpj: "22.222.222/0001-22",
      phone: "(11) 2222-2222",
      responsible: "Recepção Sul",
      active: true,
    })
    .returning();

  const [vet1] = await db
    .insert(veterinarians)
    .values({
      companyId: company.id,
      name: "Dra. Ana Souza",
      crmv: "CRMV-SP 12345",
      specialty: "Clínica geral",
      phone: "(11) 3333-3333",
      active: true,
    })
    .returning();

  const [vet2] = await db
    .insert(veterinarians)
    .values({
      companyId: company.id,
      name: "Dr. Bruno Lima",
      crmv: "CRMV-SP 23456",
      specialty: "Ortopedia animal",
      phone: "(11) 4444-4444",
      active: true,
    })
    .returning();

  await db.insert(clinicVeterinarians).values([
    { clinicId: clinic1.id, veterinarianId: vet1.id },
    { clinicId: clinic1.id, veterinarianId: vet2.id },
    { clinicId: clinic2.id, veterinarianId: vet2.id },
  ]);

  const [tutor] = await db
    .insert(tutors)
    .values({
      companyId: company.id,
      name: "Carlos Mendes",
      cpfCnpj: "111.222.333-44",
      phone: "(11) 99999-1111",
      email: "carlos.mendes@email.com",
      active: true,
    })
    .returning();

  await db.insert(pets).values([
    {
      companyId: company.id,
      tutorId: tutor.id,
      name: "Rex",
      species: "Canina",
      breed: "Labrador",
      sex: "macho",
      weightKg: 28.5,
      notes: "Sem restrições conhecidas",
      active: true,
    },
    {
      companyId: company.id,
      tutorId: tutor.id,
      name: "Mia",
      species: "Felina",
      breed: "Siamês",
      sex: "femea",
      weightKg: 4.2,
      active: true,
    },
  ]);

  const [adminUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, "admin@vet.app"))
    .limit(1);
  const [techUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, "tecnico@vet.app"))
    .limit(1);
  const [rex] = await db.select().from(pets).where(eq(pets.name, "Rex")).limit(1);

  if (adminUser && techUser && rex) {
    const examDate = new Date();
    await db.insert(exams).values({
      companyId: company.id,
      protocol: `RX-${examDate.getFullYear()}-000001`,
      clinicId: clinic1.id,
      veterinarianId: vet1.id,
      petId: rex.id,
      technicianId: techUser.id,
      examAt: examDate,
      indication: "Avaliação de tórax",
      bodyRegion: "Tórax",
      technicalNotes: "Demo: sem imagem neste seed; upload via interface.",
      status: "realizado",
      retentionDueOn: retentionDate(examDate, 5),
      createdBy: adminUser.id,
    });
  }

  console.log("Seed concluído com sucesso.");
  console.log("Contas: admin@vet.app / tecnico@vet.app / vet@vet.app — senha: Senha@1234");
}

main().catch((err) => {
  console.error("Falha no seed:", err);
  process.exit(1);
});
