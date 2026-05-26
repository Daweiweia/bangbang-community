-- ============================================================
-- 帮帮社区 · 数据库初始化脚本
-- 数据库: community_helper (utf8mb4)
-- 运行方式: mysql -u root -p < schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS community_helper DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE community_helper;

-- -------------------------------------------------------
-- 1. 用户表
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id`            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `openid`        VARCHAR(128)  NOT NULL UNIQUE COMMENT '微信 openid',
  `nickname`      VARCHAR(64)   DEFAULT ''    COMMENT '昵称',
  `avatar_url`    VARCHAR(512)  DEFAULT ''    COMMENT '头像 URL',
  `phone`         VARCHAR(32)   DEFAULT NULL  COMMENT '手机号',
  `real_name`     VARCHAR(64)   DEFAULT ''    COMMENT '真实姓名',
  `id_card`       VARCHAR(32)   DEFAULT NULL  COMMENT '身份证号',
  `credit_score`  TINYINT       DEFAULT 80    COMMENT '信用分 0-100',
  `balance`      DECIMAL(10,2) DEFAULT 0.00  COMMENT '余额',
  `status`        TINYINT       DEFAULT 1    COMMENT '账号状态 1正常 0禁用',
  `created_at`   DATETIME      DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME      DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_openid`    (`openid`),
  INDEX `idx_status`   (`status`),
  INDEX `idx_credit`  (`credit_score`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- -------------------------------------------------------
-- 2. 任务分类表
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `task_category` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name`        VARCHAR(32)  NOT NULL        COMMENT '分类名称',
  `icon`        VARCHAR(128) DEFAULT ''       COMMENT '分类图标 URL',
  `sort_order`  INT UNSIGNED DEFAULT 0         COMMENT '排序',
  `status`      TINYINT      DEFAULT 1       COMMENT '状态 1启用 0禁用',
  INDEX `idx_sort`  (`sort_order`),
  INDEX `idx_status`(`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='任务分类表';

-- -------------------------------------------------------
-- 3. 任务表
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tasks` (
  `id`           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id`      INT UNSIGNED  NOT NULL       COMMENT '发布者 ID',
  `category_id`  INT UNSIGNED  NOT NULL       COMMENT '分类 ID',
  `title`        VARCHAR(128) NOT NULL       COMMENT '任务标题',
  `description` TEXT          DEFAULT ''     COMMENT '任务描述',
  `images`       JSON         DEFAULT '[]'   COMMENT '图片列表 JSON',
  `price`        DECIMAL(10,2) NOT NULL      COMMENT '价格（元）',
  `location`     VARCHAR(256) DEFAULT ''     COMMENT '地址',
  `latitude`     DECIMAL(10,7) DEFAULT 0      COMMENT '纬度',
  `longitude`    DECIMAL(10,7) DEFAULT 0      COMMENT '经度',
  `status`       TINYINT      DEFAULT 1      COMMENT '状态 1待接单 2已接单 3进行中 4待确认 5已完成 6已下架',
  `receiver_id`  INT UNSIGNED  DEFAULT NULL   COMMENT '接单者 ID',
  `created_at`   DATETIME     DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   DATETIME     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `expire_time`  DATETIME     DEFAULT NULL   COMMENT '过期时间',
  `views`        INT UNSIGNED DEFAULT 0      COMMENT '浏览次数',
  `pending`      INT UNSIGNED DEFAULT 0      COMMENT '收藏次数',
  `reviewed`     TINYINT      DEFAULT 0      COMMENT '是否已评价 0否 1是',
  INDEX `idx_user`      (`user_id`),
  INDEX `idx_category` (`category_id`),
  INDEX `idx_status`   (`status`),
  INDEX `idx_receiver` (`receiver_id`),
  INDEX `idx_created`  (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='任务表';

-- -------------------------------------------------------
-- 4. 订单表
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `orders` (
  `id`           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `task_id`      INT UNSIGNED  NOT NULL       COMMENT '任务 ID',
  `publisher_id` INT UNSIGNED  NOT NULL       COMMENT '发布者 ID',
  `receiver_id`  INT UNSIGNED  NOT NULL       COMMENT '接单者 ID',
  `amount`       DECIMAL(10,2) NOT NULL      COMMENT '金额（元）',
  `status`       TINYINT      DEFAULT 1      COMMENT '状态 1进行中 2待开始 3已完成 4已取消 5已退款',
  `created_at`   DATETIME     DEFAULT CURRENT_TIMESTAMP,
  `completed_at` DATETIME     DEFAULT NULL   COMMENT '完成时间',
  `proof_images` JSON         DEFAULT '[]'   COMMENT '完成凭证图片',
  INDEX `idx_task`     (`task_id`),
  INDEX `idx_publisher`(`publisher_id`),
  INDEX `idx_receiver` (`receiver_id`),
  INDEX `idx_status`   (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单表';

-- -------------------------------------------------------
-- 5. 评价表（基于任务）
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `reviews` (
  `id`             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `task_id`        INT UNSIGNED NOT NULL       COMMENT '关联任务 ID',
  `reviewer_id`    INT UNSIGNED NOT NULL       COMMENT '评价者 ID',
  `reviewee_id`    INT UNSIGNED NOT NULL       COMMENT '被评价者 ID',
  `rating`         TINYINT     NOT NULL DEFAULT 5 COMMENT '综合评分 1-5',
  `punctuality`    TINYINT     NOT NULL DEFAULT 5 COMMENT '准时性 1-5',
  `completeness`   TINYINT     NOT NULL DEFAULT 5 COMMENT '完成度 1-5',
  `attitude`       TINYINT     NOT NULL DEFAULT 5 COMMENT '服务态度 1-5',
  `content`        TEXT        DEFAULT ''       COMMENT '文字评价',
  `created_at`     DATETIME    DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_task`      (`task_id`),
  INDEX `idx_reviewee`  (`reviewee_id`),
  INDEX `idx_created`   (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='任务评价表';

-- -------------------------------------------------------
-- 6. 聊天消息表
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `messages` (
  `id`           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `from_user_id` INT UNSIGNED  NOT NULL       COMMENT '发送者 ID',
  `to_user_id`   INT UNSIGNED  NOT NULL       COMMENT '接收者 ID',
  `content`      TEXT         NOT NULL       COMMENT '消息内容',
  `is_read`      TINYINT      DEFAULT 0      COMMENT '是否已读 0否 1是',
  `created_at`   DATETIME     DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_to_user`   (`to_user_id`),
  INDEX `idx_from_user` (`from_user_id`),
  INDEX `idx_created`   (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='聊天消息表';

-- -------------------------------------------------------
-- 7. 通知消息表
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `notifications` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id`    INT UNSIGNED  NOT NULL       COMMENT '接收用户 ID',
  `type`       VARCHAR(32)  NOT NULL       COMMENT '类型 task_accepted/task_completed/new_message/system 等',
  `title`      VARCHAR(128) NOT NULL       COMMENT '通知标题',
  `content`    TEXT         NOT NULL       COMMENT '通知内容',
  `related_id` INT UNSIGNED  DEFAULT NULL   COMMENT '关联 ID（任务ID/用户ID等）',
  `is_read`    TINYINT      DEFAULT 0      COMMENT '是否已读 0否 1是',
  `created_at` DATETIME     DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_user`    (`user_id`),
  INDEX `idx_is_read`(`is_read`),
  INDEX `idx_created`(`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='通知消息表';


-- ============================================================
-- 初始数据
-- ============================================================

-- 任务分类初始数据
INSERT INTO `task_category` (`name`, `icon`, `sort_order`, `status`) VALUES
  ('帮跑腿',     '🛵', 1, 1),
  ('帮搬家',     '📦', 2, 1),
  ('帮照顾',     '🌷', 3, 1),
  ('帮学习',     '📚', 4, 1),
  ('帮维修',     '🔧', 5, 1),
  ('帮其他',     '✨', 6, 1);