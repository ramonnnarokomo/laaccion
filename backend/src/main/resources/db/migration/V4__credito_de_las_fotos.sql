-- Quién hizo la foto destacada y con qué licencia, y la página de donde sale.
-- Vacíos cuando la imagen es de la casa. Sin este crédito no se puede usar una foto Creative Commons.
alter table article add column featured_image_credit varchar(200);
alter table article add column featured_image_credit_url varchar(500);
