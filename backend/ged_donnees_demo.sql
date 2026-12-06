-- =====================================================================
--  Plateforme GED — Données de démonstration + requêtes de contrôle
--  À exécuter après ged_schema_mysql.sql
--  Mot de passe de tous les comptes : "password" (hash bcrypt Laravel)
-- =====================================================================
USE ged;

-- Départements -------------------------------------------------------
INSERT INTO departments (id, name, code, description, created_at, updated_at) VALUES
 (1, 'Direction générale',     'DG',  'Direction et archives centrales', NOW(), NOW()),
 (2, 'Ressources humaines',    'RH',  'Gestion du personnel',            NOW(), NOW()),
 (3, 'Finance et comptabilité','FIN', 'Factures, budgets, bilans',       NOW(), NOW());

-- Utilisateurs --------------------------------------------------------
INSERT INTO users (id, department_id, name, email, password, is_active, created_at, updated_at) VALUES
 (1, 1, 'Admin GED',      'admin@ged.test',      '$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im', 1, NOW(), NOW()),
 (2, 1, 'Nadia Archiviste','archiviste@ged.test','$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im', 1, NOW(), NOW()),
 (3, 2, 'Salma RH',       'salma@ged.test',      '$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im', 1, NOW(), NOW()),
 (4, 3, 'Youssef Finance','youssef@ged.test',    '$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im', 1, NOW(), NOW()),
 (5, 2, 'Karim Lecteur',  'karim@ged.test',      '$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im', 1, NOW(), NOW());

-- Rôles et permissions (en Laravel : RolePermissionSeeder) -----------
INSERT INTO roles (id, name, guard_name, created_at, updated_at) VALUES
 (1,'admin','web',NOW(),NOW()), (2,'archiviste','web',NOW(),NOW()),
 (3,'employe','web',NOW(),NOW()), (4,'lecteur','web',NOW(),NOW());

INSERT INTO permissions (id, name, guard_name, created_at, updated_at) VALUES
 (1,'documents.view','web',NOW(),NOW()),        (2,'documents.view-all','web',NOW(),NOW()),
 (3,'documents.create','web',NOW(),NOW()),      (4,'documents.update','web',NOW(),NOW()),
 (5,'documents.delete','web',NOW(),NOW()),      (6,'documents.restore','web',NOW(),NOW()),
 (7,'documents.force-delete','web',NOW(),NOW()),(8,'documents.download','web',NOW(),NOW()),
 (9,'documents.share','web',NOW(),NOW()),       (10,'documents.archive','web',NOW(),NOW()),
 (11,'folders.view','web',NOW(),NOW()),         (12,'folders.create','web',NOW(),NOW()),
 (13,'folders.update','web',NOW(),NOW()),       (14,'folders.delete','web',NOW(),NOW()),
 (15,'categories.manage','web',NOW(),NOW()),    (16,'tags.manage','web',NOW(),NOW()),
 (17,'users.manage','web',NOW(),NOW()),         (18,'departments.manage','web',NOW(),NOW()),
 (19,'roles.manage','web',NOW(),NOW()),         (20,'activity-logs.view','web',NOW(),NOW());

-- admin : toutes les permissions
INSERT INTO role_has_permissions (permission_id, role_id) SELECT id, 1 FROM permissions;
-- archiviste
INSERT INTO role_has_permissions (permission_id, role_id)
 SELECT id, 2 FROM permissions WHERE name IN
 ('documents.view','documents.view-all','documents.create','documents.update','documents.delete',
  'documents.restore','documents.download','documents.share','documents.archive',
  'folders.view','folders.create','folders.update','folders.delete',
  'categories.manage','tags.manage','activity-logs.view');
-- employe
INSERT INTO role_has_permissions (permission_id, role_id)
 SELECT id, 3 FROM permissions WHERE name IN
 ('documents.view','documents.create','documents.update','documents.delete','documents.restore',
  'documents.download','documents.share','folders.view','folders.create','folders.update','folders.delete');
-- lecteur
INSERT INTO role_has_permissions (permission_id, role_id)
 SELECT id, 4 FROM permissions WHERE name IN ('documents.view','documents.download','folders.view');

INSERT INTO model_has_roles (role_id, model_type, model_id) VALUES
 (1,'App\\Models\\User',1), (2,'App\\Models\\User',2), (3,'App\\Models\\User',3),
 (3,'App\\Models\\User',4), (4,'App\\Models\\User',5);

-- Plan de classement, dossiers, étiquettes ---------------------------
INSERT INTO categories (id, parent_id, code, name, retention_months, created_at, updated_at) VALUES
 (1, NULL, 'ADM', 'Administratif', NULL, NOW(), NOW()),
 (2, 1,    'ADM-CTR', 'Contrats', 120, NOW(), NOW()),
 (3, NULL, 'FIN', 'Comptabilité', NULL, NOW(), NOW()),
 (4, 3,    'FIN-FAC', 'Factures', 120, NOW(), NOW()),
 (5, NULL, 'RH-DOS', 'Dossiers du personnel', 600, NOW(), NOW());

INSERT INTO folders (id, parent_id, user_id, department_id, name, path, created_at, updated_at) VALUES
 (1, NULL, 3, 2, 'Ressources humaines', '/1/',     NOW(), NOW()),
 (2, 1,    3, 2, 'Contrats 2026',       '/1/2/',   NOW(), NOW()),
 (3, NULL, 4, 3, 'Finance',             '/3/',     NOW(), NOW()),
 (4, 3,    4, 3, 'Factures fournisseurs','/3/4/',  NOW(), NOW()),
 (5, 4,    4, 3, 'Trimestre 1',         '/3/4/5/', NOW(), NOW());

INSERT INTO tags (id, name, color, created_at, updated_at) VALUES
 (1,'urgent','#DC2626',NOW(),NOW()), (2,'à signer','#2563EB',NOW(),NOW()), (3,'2026','#6B7280',NOW(),NOW());

-- Documents -----------------------------------------------------------
INSERT INTO documents (id, reference, title, description, folder_id, category_id, user_id, department_id,
                       status, confidentiality, document_date, content_text, created_at, updated_at) VALUES
 (1,'DOC-2026-000001','Règlement intérieur','Règlement applicable à tout le personnel',1,1,3,2,
    'active','public','2026-01-10','Le présent règlement intérieur fixe les horaires et la discipline',NOW(),NOW()),
 (2,'DOC-2026-000002','Contrat de travail — A. Bennani','CDI signé',2,2,3,2,
    'active','confidential','2026-02-01','Contrat de travail à durée indéterminée entre la société et A. Bennani',NOW(),NOW()),
 (3,'DOC-2026-000003','Note de service congés','Planning des congés annuels',1,1,3,2,
    'active','internal','2026-03-05','Les demandes de congés doivent être déposées avant le 30 avril',NOW(),NOW()),
 (4,'DOC-2026-000004','Facture F-2026-114','Facture fournisseur informatique',5,4,4,3,
    'active','internal','2026-03-18','Facture fournisseur ordinateurs portables montant total 48 000 MAD',NOW(),NOW()),
 (5,'DOC-2026-000005','Budget prévisionnel 2027','Brouillon en cours',3,3,4,3,
    'draft','internal',NULL,'Budget prévisionnel des investissements',NOW(),NOW());

INSERT INTO document_versions (document_id, user_id, version_number, original_name, file_path, mime_type,
                               extension, size, checksum, change_note, created_at, updated_at) VALUES
 (1,3,1,'reglement.pdf','documents/2026/03/9b1f0c2e.pdf','application/pdf','pdf',182044,SHA2('v1-reglement',256),'Version initiale',NOW(),NOW()),
 (1,3,2,'reglement_v2.pdf','documents/2026/04/1c7d6a90.pdf','application/pdf','pdf',190311,SHA2('v2-reglement',256),'Mise à jour des horaires',NOW(),NOW()),
 (2,3,1,'contrat_bennani.pdf','documents/2026/02/77ac01b4.pdf','application/pdf','pdf',95120,SHA2('contrat',256),NULL,NOW(),NOW()),
 (3,3,1,'note_conges.docx','documents/2026/03/3f3e9d12.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document','docx',30544,SHA2('conges',256),NULL,NOW(),NOW()),
 (4,4,1,'F-2026-114.pdf','documents/2026/03/c0ffee11.pdf','application/pdf','pdf',120400,SHA2('facture',256),NULL,NOW(),NOW()),
 (5,4,1,'budget_2027.xlsx','documents/2026/11/b0d9e4aa.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','xlsx',51200,SHA2('budget',256),NULL,NOW(),NOW());

INSERT INTO document_tag (document_id, tag_id) VALUES (2,2), (2,3), (4,1), (4,3);

-- Partages : le dossier "Factures fournisseurs" est partagé avec Salma (lecture),
-- le contrat confidentiel est partagé avec le département Direction (téléchargement).
INSERT INTO shares (document_id, folder_id, shared_by, user_id, department_id, access_level, expires_at, created_at, updated_at) VALUES
 (NULL, 4, 4, 3, NULL, 'view',     NULL,                     NOW(), NOW()),
 (2,    NULL, 3, NULL, 1, 'download', DATE_ADD(NOW(), INTERVAL 30 DAY), NOW(), NOW());

INSERT INTO share_links (document_id, user_id, token, access_level, expires_at, max_downloads, created_at, updated_at) VALUES
 (1, 3, SHA2('lien-public-reglement',256), 'download', DATE_ADD(NOW(), INTERVAL 7 DAY), 50, NOW(), NOW());

INSERT INTO favorites (user_id, document_id, created_at, updated_at) VALUES (5, 1, NOW(), NOW());
INSERT INTO comments (document_id, user_id, body, created_at, updated_at) VALUES
 (3, 5, 'Merci, est-ce que les jours fériés sont inclus ?', NOW(), NOW());
INSERT INTO access_requests (document_id, user_id, requested_level, reason, status, created_at, updated_at) VALUES
 (4, 5, 'view', 'Vérification de la facture pour le service RH', 'pending', NOW(), NOW());
INSERT INTO activity_logs (user_id, action, subject_type, subject_id, description, ip_address) VALUES
 (3, 'document.created',    'App\\Models\\Document', 1, 'Dépôt du règlement intérieur', '127.0.0.1'),
 (5, 'document.downloaded', 'App\\Models\\Document', 1, NULL, '127.0.0.1');

-- =====================================================================
--  Requêtes de contrôle
-- =====================================================================

-- R1. Documents visibles par un utilisateur (traduction SQL de la policy).
--     Les utilisateurs ayant 'documents.view-all' (admin, archiviste) voient tout.
SET @uid = 5;  -- Karim, lecteur au département RH (id 2)
SET @dep = (SELECT department_id FROM users WHERE id = @uid);

SELECT d.reference, d.title, d.confidentiality, d.status
FROM documents d
WHERE d.deleted_at IS NULL
  AND (d.status <> 'draft' OR d.user_id = @uid)
  AND (
        d.user_id = @uid
     OR d.confidentiality = 'public'
     OR (d.confidentiality = 'internal' AND d.department_id = @dep)
     OR EXISTS (SELECT 1 FROM shares s
                WHERE s.document_id = d.id
                  AND (s.user_id = @uid OR s.department_id = @dep)
                  AND (s.expires_at IS NULL OR s.expires_at > NOW()))
     OR EXISTS (SELECT 1 FROM shares s
                JOIN folders sf ON sf.id = s.folder_id
                JOIN folders df ON df.id = d.folder_id
                WHERE df.path LIKE CONCAT(sf.path, '%')
                  AND (s.user_id = @uid OR s.department_id = @dep)
                  AND (s.expires_at IS NULL OR s.expires_at > NOW()))
  )
ORDER BY d.reference;

-- R2. Recherche plein texte (mode naturel) sur titre, description et contenu.
SELECT reference, title,
       MATCH(title, description, content_text) AGAINST ('facture ordinateurs') AS score
FROM documents
WHERE MATCH(title, description, content_text) AGAINST ('facture ordinateurs')
ORDER BY score DESC;

-- R3. Version courante de chaque document (plus grand numéro).
SELECT d.reference, v.version_number, v.original_name, v.size
FROM documents d
JOIN document_versions v ON v.document_id = d.id
WHERE v.version_number = (SELECT MAX(v2.version_number) FROM document_versions v2 WHERE v2.document_id = d.id)
ORDER BY d.reference;

-- R4. Permissions effectives d'un utilisateur (via ses rôles + permissions directes).
SELECT DISTINCT p.name
FROM permissions p
JOIN role_has_permissions rp ON rp.permission_id = p.id
JOIN model_has_roles mr ON mr.role_id = rp.role_id
WHERE mr.model_type = 'App\\Models\\User' AND mr.model_id = 3
UNION
SELECT p.name FROM permissions p
JOIN model_has_permissions mp ON mp.permission_id = p.id
WHERE mp.model_type = 'App\\Models\\User' AND mp.model_id = 3
ORDER BY 1;
