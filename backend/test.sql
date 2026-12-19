/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19  Distrib 10.11.19-MariaDB, for Win64 (AMD64)
--
-- Host: 127.0.0.1    Database: GED
-- ------------------------------------------------------
-- Server version	10.11.19-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `access_requests`
--

DROP TABLE IF EXISTS `access_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `access_requests` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `document_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `requested_level` enum('view','download','edit') NOT NULL DEFAULT 'view',
  `reason` text DEFAULT NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `response` varchar(500) DEFAULT NULL,
  `processed_by` bigint(20) unsigned DEFAULT NULL,
  `processed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `access_requests_user_id_foreign` (`user_id`),
  KEY `access_requests_processed_by_foreign` (`processed_by`),
  KEY `access_requests_document_id_status_index` (`document_id`,`status`),
  CONSTRAINT `access_requests_document_id_foreign` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `access_requests_processed_by_foreign` FOREIGN KEY (`processed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `access_requests_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `access_requests`
--

LOCK TABLES `access_requests` WRITE;
/*!40000 ALTER TABLE `access_requests` DISABLE KEYS */;
INSERT INTO `access_requests` VALUES
(1,4,5,'view','Vérification de la facture pour le service RH','approved','accepter',1,'2026-12-08 21:22:46','2026-12-06 16:35:47','2026-12-08 21:22:46'),
(2,4,3,'edit','je veux modifier','approved','ghaaa nchat',4,'2026-12-17 21:55:26','2026-12-17 21:54:00','2026-12-17 21:55:26');
/*!40000 ALTER TABLE `access_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `activity_logs`
--

DROP TABLE IF EXISTS `activity_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `action` varchar(50) NOT NULL,
  `subject_type` varchar(191) DEFAULT NULL,
  `subject_id` bigint(20) unsigned DEFAULT NULL,
  `description` varchar(191) DEFAULT NULL,
  `properties` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`properties`)),
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(191) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `activity_logs_user_id_foreign` (`user_id`),
  KEY `activity_logs_subject_type_subject_id_index` (`subject_type`,`subject_id`),
  KEY `activity_logs_action_index` (`action`),
  KEY `activity_logs_created_at_index` (`created_at`),
  CONSTRAINT `activity_logs_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=116 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `activity_logs`
--

LOCK TABLES `activity_logs` WRITE;
/*!40000 ALTER TABLE `activity_logs` DISABLE KEYS */;
INSERT INTO `activity_logs` VALUES
(1,3,'document.created','App\\Models\\Document',1,'Dépôt du règlement intérieur',NULL,'127.0.0.1',NULL,'2026-12-06 16:35:47'),
(2,5,'document.downloaded','App\\Models\\Document',1,NULL,NULL,'127.0.0.1',NULL,'2026-12-06 16:35:47'),
(3,NULL,'auth.failed',NULL,NULL,'doukielhassan@gmail.com',NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36','2026-12-06 17:21:36'),
(4,NULL,'auth.failed',NULL,NULL,'doukielhassan@gmail.com',NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36','2026-12-06 17:21:42'),
(5,1,'auth.login','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT; Windows NT 10.0; fr-FR) WindowsPowerShell/5.1.22621.6060','2026-12-06 17:21:44'),
(6,NULL,'auth.failed',NULL,NULL,'doukielhassan@gmail.com',NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36','2026-12-06 17:32:27'),
(7,1,'auth.login','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36','2026-12-06 17:32:46'),
(8,1,'auth.login','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-06 21:55:25'),
(9,1,'auth.login','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:34:55'),
(10,1,'document.viewed','App\\Models\\Document',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:35:32'),
(11,1,'document.viewed','App\\Models\\Document',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:35:33'),
(12,1,'document.previewed','App\\Models\\Document',1,NULL,'{\"version\":2}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:35:40'),
(13,1,'document.previewed','App\\Models\\Document',1,NULL,'{\"version\":1}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:35:54'),
(14,1,'document.previewed','App\\Models\\Document',1,NULL,'{\"version\":2}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:36:02'),
(15,NULL,'share_link.accessed','App\\Models\\Document',1,NULL,'{\"link_id\":1}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:36:23'),
(16,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:37:39'),
(17,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:37:40'),
(18,1,'document.previewed','App\\Models\\Document',4,NULL,'{\"version\":1}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:37:43'),
(19,1,'document.viewed','App\\Models\\Document',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:39:02'),
(20,1,'document.viewed','App\\Models\\Document',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:39:03'),
(21,1,'comment.created','App\\Models\\Document',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:39:30'),
(22,1,'document.viewed','App\\Models\\Document',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:39:31'),
(23,1,'document.archived','App\\Models\\Document',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:40:24'),
(24,1,'document.viewed','App\\Models\\Document',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-07 22:40:25'),
(25,1,'auth.login','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-08 21:20:27'),
(26,1,'access_request.approved','App\\Models\\Document',4,NULL,'{\"share_id\":3}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-08 21:22:46'),
(27,1,'auth.login','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:44:57'),
(28,1,'document.viewed','App\\Models\\Document',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:52:12'),
(29,1,'document.viewed','App\\Models\\Document',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:52:13'),
(30,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:52:25'),
(31,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:52:26'),
(32,1,'document.version_uploaded','App\\Models\\Document',2,NULL,'{\"version\":2}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:53:26'),
(33,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:53:28'),
(34,1,'document.previewed','App\\Models\\Document',2,NULL,'{\"version\":2}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:53:36'),
(35,1,'document.previewed','App\\Models\\Document',2,NULL,'{\"version\":2}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:53:37'),
(36,1,'comment.created','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:53:59'),
(37,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:54:00'),
(38,1,'comment.replied','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:54:09'),
(39,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:54:10'),
(40,1,'comment.deleted','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:58:09'),
(41,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 20:58:10'),
(42,1,'share_link.created','App\\Models\\Document',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:09:16'),
(43,NULL,'share_link.accessed','App\\Models\\Document',3,NULL,'{\"link_id\":2}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:09:55'),
(44,1,'document.updated','App\\Models\\Document',4,NULL,'{\"changes\":[]}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:27:53'),
(45,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:28:02'),
(46,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:28:03'),
(47,1,'auth.logout','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:30:13'),
(48,3,'auth.login','App\\Models\\User',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:30:33'),
(49,3,'document.updated','App\\Models\\Document',2,NULL,'{\"changes\":[]}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:32:03'),
(50,3,'auth.logout','App\\Models\\User',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:36:35'),
(51,1,'auth.login','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:36:48'),
(52,1,'user.updated','App\\Models\\User',3,'salma@ged.test',NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:38:53'),
(53,3,'auth.login','App\\Models\\User',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:39:24'),
(54,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:41:38'),
(55,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:41:38'),
(56,1,'document.shared','App\\Models\\Document',2,NULL,'{\"user_id\":3,\"department_id\":null,\"access_level\":\"edit\",\"expires_at\":null}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:41:54'),
(57,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:41:57'),
(58,3,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:42:34'),
(59,3,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:42:35'),
(60,1,'document.unshared','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:43:06'),
(61,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:43:07'),
(62,3,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:43:18'),
(63,3,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:43:20'),
(64,3,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:43:29'),
(65,3,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:43:31'),
(66,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:43:55'),
(67,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:43:56'),
(68,1,'document.shared','App\\Models\\Document',4,NULL,'{\"user_id\":3,\"department_id\":null,\"access_level\":\"view\",\"expires_at\":null}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:44:07'),
(69,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:44:08'),
(70,3,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:44:35'),
(71,3,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:44:36'),
(72,1,'document.unshared','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:47:54'),
(73,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:47:56'),
(74,1,'document.shared','App\\Models\\Document',4,NULL,'{\"user_id\":3,\"department_id\":null,\"access_level\":\"edit\",\"expires_at\":null}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:48:04'),
(75,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:48:05'),
(76,3,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:48:19'),
(77,3,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:48:21'),
(78,3,'document.updated','App\\Models\\Document',4,NULL,'{\"changes\":[]}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:48:30'),
(79,3,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:48:32'),
(80,3,'document.version_uploaded','App\\Models\\Document',4,NULL,'{\"version\":2}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:49:23'),
(81,3,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:49:25'),
(82,1,'document.unshared','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:49:57'),
(83,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:49:58'),
(84,3,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:50:10'),
(85,3,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:50:12'),
(86,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:50:37'),
(87,1,'document.viewed','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:50:39'),
(88,3,'access_request.created','App\\Models\\Document',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:54:00'),
(89,3,'auth.logout','App\\Models\\User',3,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:54:56'),
(90,4,'auth.login','App\\Models\\User',4,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:55:05'),
(91,4,'access_request.approved','App\\Models\\Document',4,NULL,'{\"share_id\":7}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 21:55:26'),
(92,1,'profile.updated','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 22:13:05'),
(93,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:18:12'),
(94,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:18:13'),
(95,1,'document.shared','App\\Models\\Document',2,NULL,'{\"user_id\":5,\"department_id\":null,\"access_level\":\"view\",\"expires_at\":null}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:18:46'),
(96,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:18:49'),
(97,1,'share.updated','App\\Models\\Document',2,NULL,'{\"access_level\":\"download\",\"expires_at\":null}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:18:55'),
(98,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:18:57'),
(99,1,'share.updated','App\\Models\\Document',2,NULL,'{\"access_level\":\"edit\",\"expires_at\":null}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:19:03'),
(100,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:19:05'),
(101,1,'share.updated','App\\Models\\Document',2,NULL,'{\"access_level\":\"view\",\"expires_at\":null}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:19:11'),
(102,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:19:13'),
(103,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:20:50'),
(104,1,'document.viewed','App\\Models\\Document',2,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:20:51'),
(105,1,'share.updated','App\\Models\\Document',2,NULL,'{\"access_level\":\"view\",\"expires_at\":\"2026-12-18T23:59:59.000Z\"}','127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-17 23:21:55'),
(106,1,'auth.login','App\\Models\\User',1,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-19 17:56:08'),
(107,1,'user.updated','App\\Models\\User',5,'karim@ged.test',NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-19 18:38:13'),
(108,1,'user.updated','App\\Models\\User',5,'karim@ged.test',NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-19 18:38:29'),
(109,1,'backup.requested',NULL,NULL,NULL,NULL,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','2026-12-19 21:10:12'),
(110,NULL,'backup.failed',NULL,NULL,'The dump process failed with a non-successful exit code.',NULL,'127.0.0.1','Symfony','2026-12-19 21:21:47'),
(111,NULL,'backup.unhealthy',NULL,NULL,'There are no backups of this application at all.','{\"disk\":\"backups\"}','127.0.0.1','Symfony','2026-12-19 21:21:50'),
(112,NULL,'backup.failed',NULL,NULL,'The dump process failed with a non-successful exit code.',NULL,'127.0.0.1','Symfony','2026-12-19 21:26:13'),
(113,NULL,'backup.unhealthy',NULL,NULL,'There are no backups of this application at all.','{\"disk\":\"backups\"}','127.0.0.1','Symfony','2026-12-19 21:26:13'),
(114,NULL,'backup.failed',NULL,NULL,'The dump process failed with a non-successful exit code. — Nom de répertoire non valide.',NULL,'127.0.0.1','Symfony','2026-12-19 21:30:01'),
(115,NULL,'backup.unhealthy',NULL,NULL,'There are no backups of this application at all.','{\"disk\":\"backups\"}','127.0.0.1','Symfony','2026-12-19 21:30:01');
/*!40000 ALTER TABLE `activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cache`
--

DROP TABLE IF EXISTS `cache`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `cache` (
  `key` varchar(191) NOT NULL,
  `value` mediumtext NOT NULL,
  `expiration` bigint(20) NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cache`
--

LOCK TABLES `cache` WRITE;
/*!40000 ALTER TABLE `cache` DISABLE KEYS */;
INSERT INTO `cache` VALUES
('laravel-cache-356a192b7913b04c54574d18c28d46e6395428ab','i:1;',1797718272),
('laravel-cache-356a192b7913b04c54574d18c28d46e6395428ab:timer','i:1797718272;',1797718272),
('laravel-cache-5c785c036466adea360111aa28563bfd556b5fba','i:1;',1797706624),
('laravel-cache-5c785c036466adea360111aa28563bfd556b5fba:timer','i:1797706624;',1797706624),
('laravel-cache-spatie.permission.cache','a:3:{s:5:\"alias\";a:5:{s:1:\"a\";s:2:\"id\";s:1:\"b\";s:4:\"name\";s:1:\"c\";s:10:\"guard_name\";s:1:\"r\";s:5:\"roles\";s:1:\"j\";s:7:\"team_id\";}s:11:\"permissions\";a:20:{i:0;a:4:{s:1:\"a\";i:1;s:1:\"b\";s:14:\"documents.view\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:4:{i:0;i:1;i:1;i:2;i:2;i:3;i:3;i:4;}}i:1;a:4:{s:1:\"a\";i:2;s:1:\"b\";s:18:\"documents.view-all\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:2:{i:0;i:1;i:1;i:2;}}i:2;a:4:{s:1:\"a\";i:3;s:1:\"b\";s:16:\"documents.create\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:3:{i:0;i:1;i:1;i:2;i:2;i:3;}}i:3;a:4:{s:1:\"a\";i:4;s:1:\"b\";s:16:\"documents.update\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:3:{i:0;i:1;i:1;i:2;i:2;i:3;}}i:4;a:4:{s:1:\"a\";i:5;s:1:\"b\";s:16:\"documents.delete\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:3:{i:0;i:1;i:1;i:2;i:2;i:3;}}i:5;a:4:{s:1:\"a\";i:6;s:1:\"b\";s:17:\"documents.restore\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:3:{i:0;i:1;i:1;i:2;i:2;i:3;}}i:6;a:4:{s:1:\"a\";i:7;s:1:\"b\";s:22:\"documents.force-delete\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:1:{i:0;i:1;}}i:7;a:4:{s:1:\"a\";i:8;s:1:\"b\";s:18:\"documents.download\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:4:{i:0;i:1;i:1;i:2;i:2;i:3;i:3;i:4;}}i:8;a:4:{s:1:\"a\";i:9;s:1:\"b\";s:15:\"documents.share\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:3:{i:0;i:1;i:1;i:2;i:2;i:3;}}i:9;a:4:{s:1:\"a\";i:10;s:1:\"b\";s:17:\"documents.archive\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:2:{i:0;i:1;i:1;i:2;}}i:10;a:4:{s:1:\"a\";i:11;s:1:\"b\";s:12:\"folders.view\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:4:{i:0;i:1;i:1;i:2;i:2;i:3;i:3;i:4;}}i:11;a:4:{s:1:\"a\";i:12;s:1:\"b\";s:14:\"folders.create\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:3:{i:0;i:1;i:1;i:2;i:2;i:3;}}i:12;a:4:{s:1:\"a\";i:13;s:1:\"b\";s:14:\"folders.update\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:3:{i:0;i:1;i:1;i:2;i:2;i:3;}}i:13;a:4:{s:1:\"a\";i:14;s:1:\"b\";s:14:\"folders.delete\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:3:{i:0;i:1;i:1;i:2;i:2;i:3;}}i:14;a:4:{s:1:\"a\";i:15;s:1:\"b\";s:17:\"categories.manage\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:2:{i:0;i:1;i:1;i:2;}}i:15;a:4:{s:1:\"a\";i:16;s:1:\"b\";s:11:\"tags.manage\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:2:{i:0;i:1;i:1;i:2;}}i:16;a:4:{s:1:\"a\";i:17;s:1:\"b\";s:12:\"users.manage\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:1:{i:0;i:1;}}i:17;a:4:{s:1:\"a\";i:18;s:1:\"b\";s:18:\"departments.manage\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:1:{i:0;i:1;}}i:18;a:4:{s:1:\"a\";i:19;s:1:\"b\";s:12:\"roles.manage\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:1:{i:0;i:1;}}i:19;a:4:{s:1:\"a\";i:20;s:1:\"b\";s:18:\"activity-logs.view\";s:1:\"c\";s:3:\"web\";s:1:\"r\";a:2:{i:0;i:1;i:1;i:2;}}}s:5:\"roles\";a:4:{i:0;a:4:{s:1:\"a\";i:1;s:1:\"j\";N;s:1:\"b\";s:5:\"admin\";s:1:\"c\";s:3:\"web\";}i:1;a:4:{s:1:\"a\";i:2;s:1:\"j\";N;s:1:\"b\";s:10:\"archiviste\";s:1:\"c\";s:3:\"web\";}i:2;a:4:{s:1:\"a\";i:3;s:1:\"j\";N;s:1:\"b\";s:7:\"employe\";s:1:\"c\";s:3:\"web\";}i:3;a:4:{s:1:\"a\";i:4;s:1:\"j\";N;s:1:\"b\";s:7:\"lecteur\";s:1:\"c\";s:3:\"web\";}}}',1797792978);
/*!40000 ALTER TABLE `cache` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cache_locks`
--

DROP TABLE IF EXISTS `cache_locks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `cache_locks` (
  `key` varchar(191) NOT NULL,
  `owner` varchar(191) NOT NULL,
  `expiration` bigint(20) NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_locks_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cache_locks`
--

LOCK TABLES `cache_locks` WRITE;
/*!40000 ALTER TABLE `cache_locks` DISABLE KEYS */;
/*!40000 ALTER TABLE `cache_locks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `parent_id` bigint(20) unsigned DEFAULT NULL,
  `code` varchar(30) NOT NULL,
  `name` varchar(150) NOT NULL,
  `description` text DEFAULT NULL,
  `retention_months` smallint(5) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `categories_code_unique` (`code`),
  KEY `categories_parent_id_foreign` (`parent_id`),
  CONSTRAINT `categories_parent_id_foreign` FOREIGN KEY (`parent_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES
(1,NULL,'ADM','Administratif',NULL,NULL,'2026-12-06 16:35:46','2026-12-06 16:35:46'),
(2,1,'ADM-CTR','Contrats',NULL,120,'2026-12-06 16:35:46','2026-12-06 16:35:46'),
(3,NULL,'FIN','Comptabilité',NULL,NULL,'2026-12-06 16:35:46','2026-12-06 16:35:46'),
(4,3,'FIN-FAC','Factures',NULL,120,'2026-12-06 16:35:46','2026-12-06 16:35:46'),
(5,NULL,'RH-DOS','Dossiers du personnel',NULL,600,'2026-12-06 16:35:46','2026-12-06 16:35:46');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `comments`
--

DROP TABLE IF EXISTS `comments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `comments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `document_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `parent_id` bigint(20) unsigned DEFAULT NULL,
  `body` text NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `comments_document_id_foreign` (`document_id`),
  KEY `comments_user_id_foreign` (`user_id`),
  KEY `comments_parent_id_foreign` (`parent_id`),
  CONSTRAINT `comments_document_id_foreign` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `comments_parent_id_foreign` FOREIGN KEY (`parent_id`) REFERENCES `comments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `comments_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `comments`
--

LOCK TABLES `comments` WRITE;
/*!40000 ALTER TABLE `comments` DISABLE KEYS */;
INSERT INTO `comments` VALUES
(1,3,5,NULL,'Merci, est-ce que les jours fériés sont inclus ?','2026-12-06 16:35:47','2026-12-06 16:35:47'),
(2,3,1,NULL,'oui ils sont inclus','2026-12-07 22:39:30','2026-12-07 22:39:30'),
(3,2,1,NULL,'bien reçu','2026-12-17 20:53:59','2026-12-17 20:53:59');
/*!40000 ALTER TABLE `comments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `departments`
--

DROP TABLE IF EXISTS `departments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `departments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `code` varchar(20) NOT NULL,
  `description` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `departments_name_unique` (`name`),
  UNIQUE KEY `departments_code_unique` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `departments`
--

LOCK TABLES `departments` WRITE;
/*!40000 ALTER TABLE `departments` DISABLE KEYS */;
INSERT INTO `departments` VALUES
(1,'Direction générale','DG','Direction et archives centrales','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(2,'Ressources humaines','RH','Gestion du personnel','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(3,'Finance et comptabilité','FIN','Factures, budgets, bilans','2026-12-06 16:35:46','2026-12-06 16:35:46');
/*!40000 ALTER TABLE `departments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `document_tag`
--

DROP TABLE IF EXISTS `document_tag`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `document_tag` (
  `document_id` bigint(20) unsigned NOT NULL,
  `tag_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`document_id`,`tag_id`),
  KEY `document_tag_tag_id_foreign` (`tag_id`),
  CONSTRAINT `document_tag_document_id_foreign` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `document_tag_tag_id_foreign` FOREIGN KEY (`tag_id`) REFERENCES `tags` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `document_tag`
--

LOCK TABLES `document_tag` WRITE;
/*!40000 ALTER TABLE `document_tag` DISABLE KEYS */;
INSERT INTO `document_tag` VALUES
(2,2),
(2,3),
(4,1),
(4,3),
(4,4),
(4,6);
/*!40000 ALTER TABLE `document_tag` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `document_versions`
--

DROP TABLE IF EXISTS `document_versions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `document_versions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `document_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `version_number` int(10) unsigned NOT NULL,
  `original_name` varchar(191) NOT NULL,
  `file_path` varchar(191) NOT NULL,
  `mime_type` varchar(100) NOT NULL,
  `extension` varchar(10) DEFAULT NULL,
  `size` bigint(20) unsigned NOT NULL,
  `checksum` char(64) NOT NULL,
  `change_note` varchar(500) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `document_versions_document_id_version_number_unique` (`document_id`,`version_number`),
  KEY `document_versions_user_id_foreign` (`user_id`),
  KEY `document_versions_checksum_index` (`checksum`),
  CONSTRAINT `document_versions_document_id_foreign` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `document_versions_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `document_versions`
--

LOCK TABLES `document_versions` WRITE;
/*!40000 ALTER TABLE `document_versions` DISABLE KEYS */;
INSERT INTO `document_versions` VALUES
(1,1,3,1,'reglement.pdf','documents/2026/03/9b1f0c2e.pdf','application/pdf','pdf',182044,'151edee557c23cea261920e8c613e6109cdf3d9cbecd8d670af3448b8f1fa98e','Version initiale','2026-12-06 16:35:47','2026-12-06 16:35:47'),
(2,1,3,2,'reglement_v2.pdf','documents/2026/04/1c7d6a90.pdf','application/pdf','pdf',190311,'1b2f26844dff1bea14ed59c8352930beae4c47eabbe428516dc2284694c5e7fb','Mise à jour des horaires','2026-12-06 16:35:47','2026-12-06 16:35:47'),
(3,2,3,1,'contrat_bennani.pdf','documents/2026/02/77ac01b4.pdf','application/pdf','pdf',95120,'54f605c03d201bdfcdf9544540fd445a0616910af7efd52c2121ad67a4d933eb',NULL,'2026-12-06 16:35:47','2026-12-06 16:35:47'),
(4,3,3,1,'note_conges.docx','documents/2026/03/3f3e9d12.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document','docx',30544,'31ac2e63310d78987e4d0b880c4170f7321a99db92730ca3cbaaa19f61b6eb4b',NULL,'2026-12-06 16:35:47','2026-12-06 16:35:47'),
(5,4,4,1,'F-2026-114.pdf','documents/2026/03/c0ffee11.pdf','application/pdf','pdf',120400,'700705415442b8015ee24ae925043596dd2718263ec58b7362b37eb80e8bcb71',NULL,'2026-12-06 16:35:47','2026-12-06 16:35:47'),
(6,5,4,1,'budget_2027.xlsx','documents/2026/11/b0d9e4aa.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','xlsx',51200,'0af96a8ed622a394e8b2a239284ee46e9a7a7b0ec38191bbd08571b171118dd6',NULL,'2026-12-06 16:35:47','2026-12-06 16:35:47'),
(7,2,1,2,'Le pipeline d\'agrégation MongoDB les étapes de base.pdf','GED/Ressources humaines/Contrats 2026/DOC-2026-000002 - v2 - Le pipeline d\'agrégation MongoDB les étapes de base.pdf','application/pdf','pdf',6131364,'9e5bfdd2fea7fc50cebef3f61f623fe199922672d642ffde5154d9ced73c3199','test','2026-12-17 20:53:26','2026-12-17 23:10:58'),
(8,4,3,2,'Livret FUCAP 2026.pdf','GED/Finance/Factures fournisseurs/Trimestre 1/DOC-2026-000004 - v2 - Livret FUCAP 2026.pdf','application/pdf','pdf',11759881,'950335f2df6a46f75540d0a93bea7ef6c079c38235b4a7234d6c1fe5031b4ae7',NULL,'2026-12-17 21:49:23','2026-12-17 23:10:58');
/*!40000 ALTER TABLE `document_versions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `documents`
--

DROP TABLE IF EXISTS `documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `documents` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `reference` varchar(30) NOT NULL,
  `title` varchar(191) NOT NULL,
  `description` text DEFAULT NULL,
  `folder_id` bigint(20) unsigned DEFAULT NULL,
  `category_id` bigint(20) unsigned DEFAULT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `department_id` bigint(20) unsigned DEFAULT NULL,
  `status` enum('draft','active','archived') NOT NULL DEFAULT 'active',
  `confidentiality` enum('public','internal','confidential') NOT NULL DEFAULT 'internal',
  `document_date` date DEFAULT NULL,
  `archived_at` timestamp NULL DEFAULT NULL,
  `retention_until` date DEFAULT NULL,
  `content_text` longtext DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `documents_reference_unique` (`reference`),
  KEY `documents_folder_id_foreign` (`folder_id`),
  KEY `documents_category_id_foreign` (`category_id`),
  KEY `documents_user_id_foreign` (`user_id`),
  KEY `documents_department_id_foreign` (`department_id`),
  KEY `documents_status_index` (`status`),
  KEY `documents_confidentiality_index` (`confidentiality`),
  FULLTEXT KEY `documents_search_fulltext` (`title`,`description`,`content_text`),
  CONSTRAINT `documents_category_id_foreign` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `documents_department_id_foreign` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL,
  CONSTRAINT `documents_folder_id_foreign` FOREIGN KEY (`folder_id`) REFERENCES `folders` (`id`),
  CONSTRAINT `documents_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `documents`
--

LOCK TABLES `documents` WRITE;
/*!40000 ALTER TABLE `documents` DISABLE KEYS */;
INSERT INTO `documents` VALUES
(1,'DOC-2026-000001','Règlement intérieur','Règlement applicable à tout le personnel',1,1,3,2,'active','public','2026-01-10',NULL,NULL,'Le présent règlement intérieur fixe les horaires et la discipline','2026-12-06 16:35:47','2026-12-06 16:35:47',NULL),
(2,'DOC-2026-000002','Contrat de travail — A. Bennani','CDI signé',2,2,3,2,'active','confidential','2026-02-01',NULL,NULL,'Contrat de travail à durée indéterminée entre la société et A. Bennani','2026-12-06 16:35:47','2026-12-06 16:35:47',NULL),
(3,'DOC-2026-000003','Note de service congés','Planning des congés annuels',1,1,3,2,'archived','internal','2026-03-05','2026-12-07 22:40:24',NULL,'Les demandes de congés doivent être déposées avant le 30 avril','2026-12-06 16:35:47','2026-12-07 22:40:24',NULL),
(4,'DOC-2026-000004','Facture F-2026-114','Facture fournisseur informatique',5,4,4,3,'active','internal','2026-03-18',NULL,NULL,'Facture fournisseur ordinateurs portables montant total 48 000 MAD','2026-12-06 16:35:47','2026-12-06 16:35:47',NULL),
(5,'DOC-2026-000005','Budget prévisionnel 2027','Brouillon en cours',3,3,4,3,'draft','internal',NULL,NULL,NULL,'Budget prévisionnel des investissements','2026-12-06 16:35:47','2026-12-06 16:35:47',NULL);
/*!40000 ALTER TABLE `documents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `failed_jobs`
--

DROP TABLE IF EXISTS `failed_jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `failed_jobs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `uuid` varchar(100) NOT NULL,
  `connection` varchar(100) NOT NULL,
  `queue` varchar(100) NOT NULL,
  `payload` longtext NOT NULL,
  `exception` longtext NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`),
  KEY `failed_jobs_connection_queue_failed_at_index` (`connection`,`queue`,`failed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `failed_jobs`
--

LOCK TABLES `failed_jobs` WRITE;
/*!40000 ALTER TABLE `failed_jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `failed_jobs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `favorites`
--

DROP TABLE IF EXISTS `favorites`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `favorites` (
  `user_id` bigint(20) unsigned NOT NULL,
  `document_id` bigint(20) unsigned NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`user_id`,`document_id`),
  KEY `favorites_document_id_foreign` (`document_id`),
  CONSTRAINT `favorites_document_id_foreign` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `favorites_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `favorites`
--

LOCK TABLES `favorites` WRITE;
/*!40000 ALTER TABLE `favorites` DISABLE KEYS */;
INSERT INTO `favorites` VALUES
(5,1,'2026-12-06 16:35:47','2026-12-06 16:35:47');
/*!40000 ALTER TABLE `favorites` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `folders`
--

DROP TABLE IF EXISTS `folders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `folders` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `parent_id` bigint(20) unsigned DEFAULT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `department_id` bigint(20) unsigned DEFAULT NULL,
  `name` varchar(191) NOT NULL,
  `description` text DEFAULT NULL,
  `path` varchar(191) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `folders_parent_id_foreign` (`parent_id`),
  KEY `folders_user_id_foreign` (`user_id`),
  KEY `folders_department_id_foreign` (`department_id`),
  KEY `folders_path_index` (`path`),
  CONSTRAINT `folders_department_id_foreign` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL,
  CONSTRAINT `folders_parent_id_foreign` FOREIGN KEY (`parent_id`) REFERENCES `folders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `folders_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `folders`
--

LOCK TABLES `folders` WRITE;
/*!40000 ALTER TABLE `folders` DISABLE KEYS */;
INSERT INTO `folders` VALUES
(1,NULL,3,2,'Ressources humaines',NULL,'/1/','2026-12-06 16:35:46','2026-12-06 16:35:46',NULL),
(2,1,3,2,'Contrats 2026',NULL,'/1/2/','2026-12-06 16:35:46','2026-12-06 16:35:46',NULL),
(3,NULL,4,3,'Finance',NULL,'/3/','2026-12-06 16:35:46','2026-12-06 16:35:46',NULL),
(4,3,4,3,'Factures fournisseurs',NULL,'/3/4/','2026-12-06 16:35:46','2026-12-06 16:35:46',NULL),
(5,4,4,3,'Trimestre 1',NULL,'/3/4/5/','2026-12-06 16:35:46','2026-12-06 16:35:46',NULL),
(6,NULL,1,1,'dossier test',NULL,'/6/','2026-12-17 23:16:49','2026-12-17 23:16:49',NULL),
(7,6,1,1,'test',NULL,'/6/7/','2026-12-17 23:17:12','2026-12-17 23:17:12',NULL);
/*!40000 ALTER TABLE `folders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `job_batches`
--

DROP TABLE IF EXISTS `job_batches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `job_batches` (
  `id` varchar(100) NOT NULL,
  `name` varchar(191) NOT NULL,
  `total_jobs` int(11) NOT NULL,
  `pending_jobs` int(11) NOT NULL,
  `failed_jobs` int(11) NOT NULL,
  `failed_job_ids` longtext NOT NULL,
  `options` mediumtext DEFAULT NULL,
  `cancelled_at` int(11) DEFAULT NULL,
  `created_at` int(11) NOT NULL,
  `finished_at` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `job_batches`
--

LOCK TABLES `job_batches` WRITE;
/*!40000 ALTER TABLE `job_batches` DISABLE KEYS */;
/*!40000 ALTER TABLE `job_batches` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `jobs`
--

DROP TABLE IF EXISTS `jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `jobs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `queue` varchar(100) NOT NULL,
  `payload` longtext NOT NULL,
  `attempts` smallint(5) unsigned NOT NULL,
  `reserved_at` int(10) unsigned DEFAULT NULL,
  `available_at` int(10) unsigned NOT NULL,
  `created_at` int(10) unsigned NOT NULL,
  PRIMARY KEY (`id`),
  KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `jobs`
--

LOCK TABLES `jobs` WRITE;
/*!40000 ALTER TABLE `jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `jobs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `migrations`
--

DROP TABLE IF EXISTS `migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `migrations` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `migration` varchar(191) NOT NULL,
  `batch` int(11) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `migrations`
--

LOCK TABLES `migrations` WRITE;
/*!40000 ALTER TABLE `migrations` DISABLE KEYS */;
INSERT INTO `migrations` VALUES
(1,'0001_01_01_000000_create_users_table',1),
(2,'0001_01_01_000001_create_cache_table',1),
(3,'0001_01_01_000002_create_jobs_table',1),
(4,'2024_01_01_000000_create_passkeys_table',1),
(5,'2025_08_14_170933_add_two_factor_columns_to_users_table',1),
(6,'2026_01_01_000001_create_departments_table',1),
(7,'2026_01_01_000002_add_ged_columns_to_users_table',1),
(8,'2026_01_01_000003_create_categories_table',1),
(9,'2026_01_01_000004_create_folders_table',1),
(10,'2026_01_01_000005_create_tags_table',1),
(11,'2026_01_01_000006_create_documents_table',1),
(12,'2026_01_01_000007_create_document_versions_table',1),
(13,'2026_01_01_000008_create_document_tag_table',1),
(14,'2026_01_01_000009_create_favorites_table',1),
(15,'2026_01_01_000010_create_comments_table',1),
(16,'2026_01_01_000011_create_shares_table',1),
(17,'2026_01_01_000012_create_share_links_table',1),
(18,'2026_01_01_000013_create_access_requests_table',1),
(19,'2026_01_01_000014_create_activity_logs_table',1),
(20,'2026_11_27_204150_create_personal_access_tokens_table',1),
(21,'2026_12_01_170612_create_permission_tables',1),
(22,'2026_12_01_221339_create_notifications_table',1),
(23,'2026_12_05_220314_add_two_factor_columns_to_users_table',2),
(24,'2026_12_05_220315_create_personal_access_tokens_table',2),
(25,'2026_12_06_221907_add_two_factor_columns_to_users_table',3),
(26,'2026_12_06_221908_create_personal_access_tokens_table',3),
(27,'2026_12_08_000124_add_two_factor_columns_to_users_table',4),
(28,'2026_12_08_000125_create_personal_access_tokens_table',4),
(29,'2026_12_08_000126_default_legacy_permission_team_ids',4),
(30,'2026_12_16_000001_add_parent_id_to_comments_table',4),
(31,'2026_12_16_000002_add_user_id_to_tags_table',4);
/*!40000 ALTER TABLE `migrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `model_has_permissions`
--

DROP TABLE IF EXISTS `model_has_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `model_has_permissions` (
  `permission_id` bigint(20) unsigned NOT NULL,
  `model_type` varchar(191) NOT NULL,
  `model_id` bigint(20) unsigned NOT NULL,
  `team_id` bigint(20) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`team_id`,`permission_id`,`model_id`,`model_type`),
  KEY `model_has_permissions_model_id_model_type_index` (`model_id`,`model_type`),
  KEY `model_has_permissions_permission_id_foreign` (`permission_id`),
  KEY `model_has_permissions_team_foreign_key_index` (`team_id`),
  CONSTRAINT `model_has_permissions_permission_id_foreign` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `model_has_permissions`
--

LOCK TABLES `model_has_permissions` WRITE;
/*!40000 ALTER TABLE `model_has_permissions` DISABLE KEYS */;
INSERT INTO `model_has_permissions` VALUES
(15,'App\\Models\\User',3,0),
(16,'App\\Models\\User',3,0);
/*!40000 ALTER TABLE `model_has_permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `model_has_roles`
--

DROP TABLE IF EXISTS `model_has_roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `model_has_roles` (
  `role_id` bigint(20) unsigned NOT NULL,
  `model_type` varchar(191) NOT NULL,
  `model_id` bigint(20) unsigned NOT NULL,
  `team_id` bigint(20) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`team_id`,`role_id`,`model_id`,`model_type`),
  KEY `model_has_roles_model_id_model_type_index` (`model_id`,`model_type`),
  KEY `model_has_roles_role_id_foreign` (`role_id`),
  KEY `model_has_roles_team_foreign_key_index` (`team_id`),
  CONSTRAINT `model_has_roles_role_id_foreign` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `model_has_roles`
--

LOCK TABLES `model_has_roles` WRITE;
/*!40000 ALTER TABLE `model_has_roles` DISABLE KEYS */;
INSERT INTO `model_has_roles` VALUES
(1,'App\\Models\\User',1,0),
(2,'App\\Models\\User',2,0),
(3,'App\\Models\\User',3,0),
(3,'App\\Models\\User',4,0),
(4,'App\\Models\\User',5,0);
/*!40000 ALTER TABLE `model_has_roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` char(36) NOT NULL,
  `type` varchar(191) NOT NULL,
  `notifiable_type` varchar(191) NOT NULL,
  `notifiable_id` bigint(20) unsigned NOT NULL,
  `data` text NOT NULL,
  `read_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `notifications_notifiable_type_notifiable_id_index` (`notifiable_type`,`notifiable_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
INSERT INTO `notifications` VALUES
('1c797ee5-d425-43a9-bd4f-869b0feba346','App\\Notifications\\AccessRequestUpdated','App\\Models\\User',5,'{\"kind\":\"access_request\",\"event\":\"approved\",\"title\":\"Demande accept\\u00e9e\",\"message\":\"Votre demande d\'acc\\u00e8s \\u00e0 DOC-2026-000004 \\u2014 Facture F-2026-114 a \\u00e9t\\u00e9 accept\\u00e9e.\",\"document_id\":4,\"access_request_id\":1}',NULL,'2026-12-08 21:22:48','2026-12-08 21:22:48'),
('22f2eeba-5c55-4bad-8e20-c0c4c1812e39','App\\Notifications\\BackupProblem','App\\Models\\User',1,'{\"kind\":\"backup\",\"event\":\"unhealthy\",\"disk\":\"backups\",\"title\":\"Sauvegarde \\u00e0 v\\u00e9rifier\",\"message\":\"La derni\\u00e8re sauvegarde est trop ancienne ou trop volumineuse (Serveur (local)). There are no backups of this application at all.\"}',NULL,'2026-12-19 21:30:01','2026-12-19 21:30:01'),
('2a010ceb-b999-4152-b9d1-fe020009aecc','App\\Notifications\\BackupProblem','App\\Models\\User',1,'{\"kind\":\"backup\",\"event\":\"failed\",\"disk\":null,\"title\":\"Sauvegarde \\u00e9chou\\u00e9e\",\"message\":\"La sauvegarde n\'a pas pu \\u00eatre enregistr\\u00e9e. The dump process failed with a non-successful exit code. \\u2014 Nom de r\\u00e9pertoire non valide.\"}',NULL,'2026-12-19 21:30:01','2026-12-19 21:30:01'),
('2f9815e1-b67c-4418-a090-174910a3064f','App\\Notifications\\AccessRequestUpdated','App\\Models\\User',3,'{\"kind\":\"access_request\",\"event\":\"approved\",\"title\":\"Demande accept\\u00e9e\",\"message\":\"Votre demande d\'acc\\u00e8s \\u00e0 DOC-2026-000004 \\u2014 Facture F-2026-114 a \\u00e9t\\u00e9 accept\\u00e9e.\",\"document_id\":4,\"access_request_id\":2}',NULL,'2026-12-17 21:55:26','2026-12-17 21:55:26'),
('504ef2b4-1040-4bbe-bc63-5a5df63c78e0','App\\Notifications\\DocumentShared','App\\Models\\User',5,'{\"kind\":\"share\",\"title\":\"Nouveau partage\",\"message\":\"Admin GED a partag\\u00e9 DOC-2026-000002 \\u2014 Contrat de travail \\u2014 A. Bennani avec vous (Lecture).\",\"document_id\":2,\"folder_id\":null,\"share_id\":8,\"access_level\":\"view\"}',NULL,'2026-12-17 23:18:46','2026-12-17 23:18:46'),
('543fccc5-8f38-4bbf-b56b-5eb0cc6d9a55','App\\Notifications\\DocumentShared','App\\Models\\User',3,'{\"kind\":\"share\",\"title\":\"Nouveau partage\",\"message\":\"Admin GED a partag\\u00e9 DOC-2026-000004 \\u2014 Facture F-2026-114 avec vous (Lecture).\",\"document_id\":4,\"folder_id\":null,\"share_id\":5,\"access_level\":\"view\"}','2026-12-17 21:44:32','2026-12-17 21:44:07','2026-12-17 21:44:32'),
('5a089e9d-798b-411b-a3b6-4888110719c4','App\\Notifications\\DocumentShared','App\\Models\\User',3,'{\"kind\":\"share\",\"title\":\"Nouveau partage\",\"message\":\"Admin GED a partag\\u00e9 DOC-2026-000002 \\u2014 Contrat de travail \\u2014 A. Bennani avec vous (Modification).\",\"document_id\":2,\"folder_id\":null,\"share_id\":4,\"access_level\":\"edit\"}','2026-12-17 21:42:31','2026-12-17 21:41:55','2026-12-17 21:42:31'),
('6499d243-a723-42c9-8182-d2b6c66d4625','App\\Notifications\\BackupProblem','App\\Models\\User',1,'{\"kind\":\"backup\",\"event\":\"failed\",\"disk\":null,\"title\":\"Sauvegarde \\u00e9chou\\u00e9e\",\"message\":\"La sauvegarde n\'a pas pu \\u00eatre enregistr\\u00e9e. The dump process failed with a non-successful exit code.\"}',NULL,'2026-12-19 21:26:13','2026-12-19 21:26:13'),
('830bece8-fdcb-4d60-8332-af36cf665edb','App\\Notifications\\DocumentShared','App\\Models\\User',3,'{\"kind\":\"share\",\"title\":\"Nouveau partage\",\"message\":\"Admin GED a partag\\u00e9 DOC-2026-000004 \\u2014 Facture F-2026-114 avec vous (Modification).\",\"document_id\":4,\"folder_id\":null,\"share_id\":6,\"access_level\":\"edit\"}','2026-12-17 21:49:34','2026-12-17 21:48:04','2026-12-17 21:49:34'),
('89f40698-3e1a-48d3-9742-030dd8112980','App\\Notifications\\BackupProblem','App\\Models\\User',1,'{\"kind\":\"backup\",\"event\":\"failed\",\"disk\":null,\"title\":\"Sauvegarde \\u00e9chou\\u00e9e\",\"message\":\"La sauvegarde n\'a pas pu \\u00eatre enregistr\\u00e9e. The dump process failed with a non-successful exit code.\"}',NULL,'2026-12-19 21:21:49','2026-12-19 21:21:49'),
('8be80eb4-c628-470d-bede-b11c3b7a423e','App\\Notifications\\BackupProblem','App\\Models\\User',1,'{\"kind\":\"backup\",\"event\":\"unhealthy\",\"disk\":\"backups\",\"title\":\"Sauvegarde \\u00e0 v\\u00e9rifier\",\"message\":\"La derni\\u00e8re sauvegarde est trop ancienne ou trop volumineuse (Serveur (local)). There are no backups of this application at all.\"}',NULL,'2026-12-19 21:21:50','2026-12-19 21:21:50'),
('9626904c-7114-4e2d-b6ab-7455efb3c743','App\\Notifications\\BackupProblem','App\\Models\\User',1,'{\"kind\":\"backup\",\"event\":\"unhealthy\",\"disk\":\"backups\",\"title\":\"Sauvegarde \\u00e0 v\\u00e9rifier\",\"message\":\"La derni\\u00e8re sauvegarde est trop ancienne ou trop volumineuse (Serveur (local)). There are no backups of this application at all.\"}',NULL,'2026-12-19 21:26:13','2026-12-19 21:26:13'),
('ff55275a-1d7b-4ddb-85ae-b216d902a698','App\\Notifications\\AccessRequestUpdated','App\\Models\\User',4,'{\"kind\":\"access_request\",\"event\":\"created\",\"title\":\"Nouvelle demande d\'acc\\u00e8s\",\"message\":\"Salma RH demande un acc\\u00e8s \\u00ab Modification \\u00bb \\u00e0 DOC-2026-000004 \\u2014 Facture F-2026-114.\",\"document_id\":4,\"access_request_id\":2}',NULL,'2026-12-17 21:54:00','2026-12-17 21:54:00');
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `passkeys`
--

DROP TABLE IF EXISTS `passkeys`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `passkeys` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `name` varchar(191) NOT NULL,
  `credential_id` varchar(191) NOT NULL,
  `credential` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`credential`)),
  `last_used_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `passkeys_credential_id_unique` (`credential_id`),
  KEY `passkeys_user_id_index` (`user_id`),
  CONSTRAINT `passkeys_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `passkeys`
--

LOCK TABLES `passkeys` WRITE;
/*!40000 ALTER TABLE `passkeys` DISABLE KEYS */;
/*!40000 ALTER TABLE `passkeys` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `password_reset_tokens`
--

DROP TABLE IF EXISTS `password_reset_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `password_reset_tokens` (
  `email` varchar(191) NOT NULL,
  `token` varchar(191) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `password_reset_tokens`
--

LOCK TABLES `password_reset_tokens` WRITE;
/*!40000 ALTER TABLE `password_reset_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `password_reset_tokens` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `permissions`
--

DROP TABLE IF EXISTS `permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(191) NOT NULL,
  `guard_name` varchar(191) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `permissions_name_guard_name_unique` (`name`,`guard_name`)
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissions`
--

LOCK TABLES `permissions` WRITE;
/*!40000 ALTER TABLE `permissions` DISABLE KEYS */;
INSERT INTO `permissions` VALUES
(1,'documents.view','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(2,'documents.view-all','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(3,'documents.create','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(4,'documents.update','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(5,'documents.delete','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(6,'documents.restore','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(7,'documents.force-delete','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(8,'documents.download','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(9,'documents.share','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(10,'documents.archive','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(11,'folders.view','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(12,'folders.create','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(13,'folders.update','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(14,'folders.delete','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(15,'categories.manage','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(16,'tags.manage','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(17,'users.manage','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(18,'departments.manage','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(19,'roles.manage','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(20,'activity-logs.view','web','2026-12-06 16:35:46','2026-12-06 16:35:46');
/*!40000 ALTER TABLE `permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personal_access_tokens`
--

DROP TABLE IF EXISTS `personal_access_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `personal_access_tokens` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `tokenable_type` varchar(191) NOT NULL,
  `tokenable_id` bigint(20) unsigned NOT NULL,
  `name` text NOT NULL,
  `token` varchar(64) NOT NULL,
  `abilities` text DEFAULT NULL,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
  KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`),
  KEY `personal_access_tokens_expires_at_index` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personal_access_tokens`
--

LOCK TABLES `personal_access_tokens` WRITE;
/*!40000 ALTER TABLE `personal_access_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `personal_access_tokens` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `role_has_permissions`
--

DROP TABLE IF EXISTS `role_has_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `role_has_permissions` (
  `permission_id` bigint(20) unsigned NOT NULL,
  `role_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`permission_id`,`role_id`),
  KEY `role_has_permissions_role_id_foreign` (`role_id`),
  CONSTRAINT `role_has_permissions_permission_id_foreign` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `role_has_permissions_role_id_foreign` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `role_has_permissions`
--

LOCK TABLES `role_has_permissions` WRITE;
/*!40000 ALTER TABLE `role_has_permissions` DISABLE KEYS */;
INSERT INTO `role_has_permissions` VALUES
(1,1),
(1,2),
(1,3),
(1,4),
(2,1),
(2,2),
(3,1),
(3,2),
(3,3),
(4,1),
(4,2),
(4,3),
(5,1),
(5,2),
(5,3),
(6,1),
(6,2),
(6,3),
(7,1),
(8,1),
(8,2),
(8,3),
(8,4),
(9,1),
(9,2),
(9,3),
(10,1),
(10,2),
(11,1),
(11,2),
(11,3),
(11,4),
(12,1),
(12,2),
(12,3),
(13,1),
(13,2),
(13,3),
(14,1),
(14,2),
(14,3),
(15,1),
(15,2),
(16,1),
(16,2),
(17,1),
(18,1),
(19,1),
(20,1),
(20,2);
/*!40000 ALTER TABLE `role_has_permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `roles`
--

DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `team_id` bigint(20) unsigned DEFAULT NULL,
  `name` varchar(191) NOT NULL,
  `guard_name` varchar(191) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `roles_team_id_name_guard_name_unique` (`team_id`,`name`,`guard_name`),
  KEY `roles_team_foreign_key_index` (`team_id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES
(1,NULL,'admin','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(2,NULL,'archiviste','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(3,NULL,'employe','web','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(4,NULL,'lecteur','web','2026-12-06 16:35:46','2026-12-06 16:35:46');
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sessions`
--

DROP TABLE IF EXISTS `sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `sessions` (
  `id` varchar(191) NOT NULL,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `payload` longtext NOT NULL,
  `last_activity` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_user_id_index` (`user_id`),
  KEY `sessions_last_activity_index` (`last_activity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sessions`
--

LOCK TABLES `sessions` WRITE;
/*!40000 ALTER TABLE `sessions` DISABLE KEYS */;
INSERT INTO `sessions` VALUES
('gywfyNxHNgaSY9Lpjnyf18TuuWPwHTtRGGIv2IgP',1,'127.0.0.1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36','eyJfdG9rZW4iOiJxblRZdVhkZGpQZ053YXFmaHY5c1ZjWHNDZ3VYb0doWFBWalZDd0tBIiwiX2ZsYXNoIjp7Im9sZCI6W10sIm5ldyI6W119LCJfcHJldmlvdXMiOnsidXJsIjoiaHR0cDpcL1wvMTI3LjAuMC4xOjgwMDBcL3NhbmN0dW1cL2NzcmYtY29va2llIiwicm91dGUiOiJzYW5jdHVtLmNzcmYtY29va2llIn0sImxvZ2luX3dlYl81OWJhMzZhZGRjMmIyZjk0MDE1ODBmMDE0YzdmNThlYTRlMzA5ODlkIjoxLCJwYXNzd29yZF9oYXNoX3dlYiI6ImE4ZmZjMDM5NmYwNGJmYzQ0ODY4ZThhZTBlYWQxZjA1OWZlZTg0NWJhNGYyMWYzMGRkNmZmZTBjMWJhNDYxNGEifQ==',1797718360);
/*!40000 ALTER TABLE `sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `share_links`
--

DROP TABLE IF EXISTS `share_links`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `share_links` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `document_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `token` char(64) NOT NULL,
  `password` varchar(191) DEFAULT NULL,
  `access_level` enum('view','download') NOT NULL DEFAULT 'download',
  `expires_at` timestamp NULL DEFAULT NULL,
  `max_downloads` int(10) unsigned DEFAULT NULL,
  `download_count` int(10) unsigned NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `share_links_token_unique` (`token`),
  KEY `share_links_document_id_foreign` (`document_id`),
  KEY `share_links_user_id_foreign` (`user_id`),
  CONSTRAINT `share_links_document_id_foreign` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `share_links_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `share_links`
--

LOCK TABLES `share_links` WRITE;
/*!40000 ALTER TABLE `share_links` DISABLE KEYS */;
INSERT INTO `share_links` VALUES
(1,1,3,'b6918c34a0b6d4f5db8e140a71dd7a2acc83af3202e29dfdd42da11b606f9669',NULL,'download','2026-12-13 16:35:47',50,1,1,'2026-12-06 16:35:47','2026-12-07 22:36:23'),
(2,3,1,'FoPa3Z3yQd1PGvxNhoRPuWRzvGwyIQ9Sls1XONSBPtGjI1U4d5YP1joDNadpFkmO','$2y$12$PuxagoBeX11UiTLQc0KZluwlXKRJFGQxyoasW892jZrQNQ1Y8LucW','view','2026-12-18 21:09:00',12,1,1,'2026-12-17 21:09:16','2026-12-17 21:09:55');
/*!40000 ALTER TABLE `share_links` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `shares`
--

DROP TABLE IF EXISTS `shares`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `shares` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `document_id` bigint(20) unsigned DEFAULT NULL,
  `folder_id` bigint(20) unsigned DEFAULT NULL,
  `shared_by` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `department_id` bigint(20) unsigned DEFAULT NULL,
  `access_level` enum('view','download','edit') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'view',
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `shares_document_id_foreign` (`document_id`),
  KEY `shares_folder_id_foreign` (`folder_id`),
  KEY `shares_shared_by_foreign` (`shared_by`),
  KEY `shares_user_id_foreign` (`user_id`),
  KEY `shares_department_id_foreign` (`department_id`),
  CONSTRAINT `shares_department_id_foreign` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `shares_document_id_foreign` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `shares_folder_id_foreign` FOREIGN KEY (`folder_id`) REFERENCES `folders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `shares_shared_by_foreign` FOREIGN KEY (`shared_by`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `shares_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `shares`
--

LOCK TABLES `shares` WRITE;
/*!40000 ALTER TABLE `shares` DISABLE KEYS */;
INSERT INTO `shares` VALUES
(1,NULL,4,4,3,NULL,'view',NULL,'2026-12-06 16:35:47','2026-12-06 16:35:47'),
(2,2,NULL,3,NULL,1,'download','2027-01-05 16:35:47','2026-12-06 16:35:47','2026-12-06 16:35:47'),
(3,4,NULL,1,5,NULL,'view',NULL,'2026-12-08 21:22:46','2026-12-08 21:22:46'),
(7,4,NULL,4,3,NULL,'edit',NULL,'2026-12-17 21:55:26','2026-12-17 21:55:26'),
(8,2,NULL,1,5,NULL,'view','2026-12-18 22:59:59','2026-12-17 23:18:46','2026-12-17 23:21:55');
/*!40000 ALTER TABLE `shares` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tags`
--

DROP TABLE IF EXISTS `tags`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `tags` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `name` varchar(50) NOT NULL,
  `color` varchar(7) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `tags_name_user_id_unique` (`name`,`user_id`),
  KEY `tags_user_id_foreign` (`user_id`),
  CONSTRAINT `tags_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tags`
--

LOCK TABLES `tags` WRITE;
/*!40000 ALTER TABLE `tags` DISABLE KEYS */;
INSERT INTO `tags` VALUES
(1,NULL,'urgent','#DC2626','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(2,NULL,'à signer','#0a41b8','2026-12-06 16:35:46','2026-12-07 22:44:42'),
(3,NULL,'2026','#6B7280','2026-12-06 16:35:46','2026-12-06 16:35:46'),
(4,1,'Hassan','#465FFF','2026-12-17 21:27:12','2026-12-17 21:27:12'),
(5,1,'mohamed 2026','#12B76A','2026-12-17 21:27:26','2026-12-17 21:27:26'),
(6,3,'mohamed','#465FFF','2026-12-17 21:31:20','2026-12-17 21:31:20');
/*!40000 ALTER TABLE `tags` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `department_id` bigint(20) unsigned DEFAULT NULL,
  `name` varchar(191) NOT NULL,
  `email` varchar(191) NOT NULL,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(191) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `avatar_path` varchar(191) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `last_login_at` timestamp NULL DEFAULT NULL,
  `two_factor_secret` text DEFAULT NULL,
  `two_factor_recovery_codes` text DEFAULT NULL,
  `two_factor_confirmed_at` timestamp NULL DEFAULT NULL,
  `remember_token` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`),
  KEY `users_department_id_foreign` (`department_id`),
  CONSTRAINT `users_department_id_foreign` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES
(1,1,'Admin GED','admin@ged.test',NULL,'$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im',NULL,'avatars/BKE54UqCyHdNg9HT9dB1T7xJ8RWfkiFmzqtu1D5i.png',1,'2026-12-19 17:56:08',NULL,NULL,NULL,NULL,'2026-12-06 16:35:46','2026-12-19 17:56:08'),
(2,1,'Nadia Archiviste','archiviste@ged.test',NULL,'$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im',NULL,NULL,1,NULL,NULL,NULL,NULL,NULL,'2026-12-06 16:35:46','2026-12-06 16:35:46'),
(3,2,'Salma RH','salma@ged.test',NULL,'$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im',NULL,NULL,1,'2026-12-17 21:39:24',NULL,NULL,NULL,NULL,'2026-12-06 16:35:46','2026-12-17 21:39:24'),
(4,3,'Youssef Finance','youssef@ged.test',NULL,'$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im',NULL,NULL,1,'2026-12-17 21:55:05',NULL,NULL,NULL,NULL,'2026-12-06 16:35:46','2026-12-17 21:55:05'),
(5,2,'Karim Lecteur','karim@ged.test',NULL,'$2y$12$OvrXSEs/H9Ny4Z7yoAFhje.qxYX82vFMlNaQMzE59N1gSBLBj01Im',NULL,NULL,1,NULL,NULL,NULL,NULL,NULL,'2026-12-06 16:35:46','2026-12-06 16:35:46');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-19 23:31:12
