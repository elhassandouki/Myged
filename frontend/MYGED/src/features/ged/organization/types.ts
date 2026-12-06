export interface Department {
  id: number;
  name: string;
  code: string;
  description: string;
}

export interface GedUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  departmentId: number | null;
  roles: number[];
  directPermissionIds: number[];
  isActive: boolean;
}

export const initialDepartments: Department[] = [
  {
    id: 1,
    name: "Direction générale",
    code: "DG",
    description: "",
  },
  {
    id: 2,
    name: "Ressources humaines",
    code: "RH",
    description: "",
  },
  {
    id: 3,
    name: "Finance et comptabilité",
    code: "FIN",
    description: "",
  },
];

export const initialUsers: GedUser[] = [
  {
    id: 1,
    name: "Admin GED",
    email: "admin@ged.test",
    phone: "",
    departmentId: 1,
    roles: [1],
    directPermissionIds: [],
    isActive: true,
  },
  {
    id: 2,
    name: "Nadia Archiviste",
    email: "archiviste@ged.test",
    phone: "",
    departmentId: 1,
    roles: [2],
    directPermissionIds: [],
    isActive: true,
  },
  {
    id: 3,
    name: "Salma RH",
    email: "salma@ged.test",
    phone: "",
    departmentId: 2,
    roles: [3],
    directPermissionIds: [],
    isActive: true,
  },
  {
    id: 4,
    name: "Youssef Finance",
    email: "youssef@ged.test",
    phone: "",
    departmentId: 3,
    roles: [3],
    directPermissionIds: [],
    isActive: true,
  },
  {
    id: 5,
    name: "Karim Lecteur",
    email: "karim@ged.test",
    phone: "",
    departmentId: 2,
    roles: [4],
    directPermissionIds: [],
    isActive: true,
  },
];
