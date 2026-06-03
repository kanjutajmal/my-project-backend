-- ============================================================
-- Store Relational Database - Full Schema + Seed Data
-- Run: mysql -u root -p < schema.sql
-- ============================================================

DROP DATABASE IF EXISTS store;
CREATE DATABASE store;
USE store;

-- ========================
-- TABLE DEFINITIONS
-- ========================

CREATE TABLE Customer (
    customer_id INT PRIMARY KEY AUTO_INCREMENT,
    full_name   VARCHAR(100) NOT NULL,
    email       VARCHAR(100) NOT NULL UNIQUE,
    phone       VARCHAR(20)  UNIQUE,
    address     VARCHAR(200),
    password    VARCHAR(100) NOT NULL,
    role        VARCHAR(50)  NOT NULL DEFAULT 'customer'
);

CREATE TABLE Vendor (
    vendor_id   INT PRIMARY KEY AUTO_INCREMENT,
    vendor_name VARCHAR(100) NOT NULL,
    email       VARCHAR(100) NOT NULL UNIQUE,
    phone       VARCHAR(20)  UNIQUE,
    address     VARCHAR(200)
);

CREATE TABLE Category (
    category_id   INT PRIMARY KEY AUTO_INCREMENT,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    description   VARCHAR(200)
);

CREATE TABLE Product (
    product_id     INT PRIMARY KEY AUTO_INCREMENT,
    vendor_id      INT            NOT NULL,
    category_id    INT            NOT NULL,
    product_name   VARCHAR(100)   NOT NULL,
    description    TEXT,
    price          DECIMAL(10,2)  NOT NULL,
    stock_quantity INT            NOT NULL DEFAULT 0,
    FOREIGN KEY (vendor_id)   REFERENCES Vendor(vendor_id),
    FOREIGN KEY (category_id) REFERENCES Category(category_id)
);

CREATE TABLE Orders (
    order_id     INT PRIMARY KEY AUTO_INCREMENT,
    customer_id  INT            NOT NULL,
    order_date   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10,2)  NOT NULL,
    order_status VARCHAR(30)    DEFAULT 'Pending',
    FOREIGN KEY (customer_id) REFERENCES Customer(customer_id)
);

CREATE TABLE Order_Item (
    order_item_id INT PRIMARY KEY AUTO_INCREMENT,
    order_id      INT           NOT NULL,
    product_id    INT           NOT NULL,
    quantity      INT           NOT NULL,
    unit_price    DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id)   REFERENCES Orders(order_id),
    FOREIGN KEY (product_id) REFERENCES Product(product_id)
);

CREATE TABLE Payment (
    payment_id     INT PRIMARY KEY AUTO_INCREMENT,
    order_id       INT           NOT NULL UNIQUE,
    payment_date   DATETIME      DEFAULT CURRENT_TIMESTAMP,
    amount         DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(50),
    payment_status VARCHAR(30)   DEFAULT 'Unpaid',
    FOREIGN KEY (order_id) REFERENCES Orders(order_id)
);

CREATE TABLE Shipment (
    shipment_id      INT PRIMARY KEY AUTO_INCREMENT,
    order_id         INT          NOT NULL UNIQUE,
    shipment_date    DATETIME,
    delivery_date    DATETIME,
    shipment_status  VARCHAR(30)  DEFAULT 'Preparing',
    tracking_number  VARCHAR(100) UNIQUE,
    FOREIGN KEY (order_id) REFERENCES Orders(order_id)
);

CREATE TABLE Review (
    review_id   INT PRIMARY KEY AUTO_INCREMENT,
    customer_id INT         NOT NULL,
    product_id  INT         NOT NULL,
    rating      INT         NOT NULL,
    comment     VARCHAR(300),
    FOREIGN KEY (customer_id) REFERENCES Customer(customer_id),
    FOREIGN KEY (product_id)  REFERENCES Product(product_id)
);

-- Employee table for SQL Explorer GROUP BY / HAVING demo queries
CREATE TABLE Employee (
    EmployeeID   INT PRIMARY KEY AUTO_INCREMENT,
    full_name    VARCHAR(100)   NOT NULL,
    ExperienceID INT            NOT NULL,
    Salary       DECIMAL(10,2)  NOT NULL
);

-- ========================
-- SEED DATA
-- ========================

INSERT INTO Customer (full_name, email, phone, address, password, role) VALUES
  ('Ali Raza',    'ali@gmail.com',   '03001234567', 'Lahore',      'ali123',    'customer'),
  ('Ajmal Admin', 'ajmal@gmail.com', '03211234567', 'Karachi HQ',  '123123123', 'admin');

INSERT INTO Vendor (vendor_name, email, phone, address) VALUES
  ('Tech Store', 'tech@shop.com', '03112223344', 'Karachi');

INSERT INTO Category (category_name, description) VALUES
  ('Electronics', 'Electronic products');

INSERT INTO Product (vendor_id, category_id, product_name, description, price, stock_quantity) VALUES
  (1, 1, 'Wireless Mouse', 'Bluetooth mouse', 1500.00, 48);

INSERT INTO Orders (customer_id, total_amount, order_status) VALUES
  (1, 3000.00, 'Confirmed');

INSERT INTO Order_Item (order_id, product_id, quantity, unit_price) VALUES
  (1, 1, 2, 1500.00);

INSERT INTO Payment (order_id, amount, payment_method, payment_status) VALUES
  (1, 3000.00, 'Credit Card', 'Paid');

INSERT INTO Shipment (order_id, shipment_date, shipment_status, tracking_number) VALUES
  (1, NOW(), 'Dispatched', 'TRK123456');

INSERT INTO Review (customer_id, product_id, rating, comment) VALUES
  (1, 1, 5, 'Excellent product, very satisfied.');

INSERT INTO Employee (full_name, ExperienceID, Salary) VALUES
  ('John Doe',       2, 5500.00),
  ('Jane Smith',     2, 6200.00),
  ('Bob Johnson',    2, 4800.00),
  ('Alice Williams', 1, 3500.00),
  ('Charlie Brown',  1, 3200.00),
  ('David Miller',   3, 8500.00),
  ('Eva Davis',      3, 9000.00),
  ('Frank Wilson',   3, 7800.00);
