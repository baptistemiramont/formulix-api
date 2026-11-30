#!/bin/sh
# The API's database user, created or brought up to date: the rows of the API's database, never its schema
# MySQL runs it on a new data directory, a deployment runs it again on the live one (npm run app-user):
# it runs inside the database container, so the root password never leaves it (documents/adr/0003-database-reached-with-least-privilege.md)
set -eu

: "${DB_APP_USER:?The DB_APP_USER variable is missing}"
: "${DB_APP_PASSWORD:?The DB_APP_PASSWORD variable is missing}"

case "$DB_APP_USER" in
	*[!A-Za-z0-9_]*) echo "DB_APP_USER may only hold letters, digits and underscores" >&2; exit 1 ;;
esac

# Quotes and backslashes doubled: the password stays a string literal whatever it holds
password=$(printf '%s' "$DB_APP_PASSWORD" | sed -e 's/\\/\\\\/g' -e "s/'/''/g")

MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --user=root <<SQL
CREATE USER IF NOT EXISTS '$DB_APP_USER'@'%' IDENTIFIED BY '$password';
ALTER USER '$DB_APP_USER'@'%' IDENTIFIED BY '$password';
REVOKE ALL PRIVILEGES, GRANT OPTION FROM '$DB_APP_USER'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON \`$MYSQL_DATABASE\`.* TO '$DB_APP_USER'@'%';
SQL

echo "$DB_APP_USER may read and write the rows of $MYSQL_DATABASE, nothing more"
