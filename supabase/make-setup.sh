#!/bin/sh
# Rebuilds setup-all.sql (one file to paste into the SQL Editor) from the parts.
cd "$(dirname "$0")" && { echo "begin;"; cat migrations/*.sql; echo "commit;"; } > setup-all.sql
