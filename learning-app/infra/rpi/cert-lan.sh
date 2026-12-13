#!/bin/sh
# Certyfikat HTTPS dla sieci lokalnej: wlasny urzad (CA) + certyfikat serwera podpisany tym urzedem.
# Klucz urzedu jest kasowany od razu po podpisaniu: certyfikatu zainstalowanego na telefonie nie da sie uzyc
# do podrobienia innych stron. Odnowienie (po ok. 2 latach albo przy zmianie IP) = nowy certyfikat na telefonach.
# Uzycie: rpi/cert-lan.sh mojelingo.local 192.168.1.5
set -eu
[ $# -eq 2 ] || { echo "Uzycie: $0 <nazwa.local> <adres-IP>"; exit 1; }
NAME=$1; IP=$2
OUT=$(cd "$(dirname "$0")/../caddy" && pwd)
[ ! -e "$OUT/certs/server.crt" ] || { echo "Certyfikat juz jest: $OUT/certs (usun, aby wystawic nowy)"; exit 1; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
umask 077
cat > "$TMP/ca.cnf" <<C
[req]
distinguished_name=dn
x509_extensions=ext
prompt=no
[dn]
CN=MojeLingo (siec lokalna)
[ext]
basicConstraints=critical,CA:TRUE,pathlen:0
keyUsage=critical,keyCertSign,cRLSign
subjectKeyIdentifier=hash
nameConstraints=critical,permitted;DNS:$NAME,permitted;IP:$IP/255.255.255.255
C
cat > "$TMP/srv.ext" <<C
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature
extendedKeyUsage=serverAuth
subjectAltName=DNS:$NAME,IP:$IP
authorityKeyIdentifier=keyid
C
openssl ecparam -name prime256v1 -genkey -noout -out "$TMP/ca.key"
openssl req -x509 -new -key "$TMP/ca.key" -sha256 -days 3650 -config "$TMP/ca.cnf" -out "$TMP/ca.crt"
openssl ecparam -name prime256v1 -genkey -noout -out "$TMP/server.key"
openssl req -new -key "$TMP/server.key" -subj "/CN=$NAME" -out "$TMP/server.csr"
# iOS odrzuca certyfikaty serwera wazne dluzej niz 825 dni
openssl x509 -req -in "$TMP/server.csr" -CA "$TMP/ca.crt" -CAkey "$TMP/ca.key" -CAcreateserial -sha256 -days 820 \
  -extfile "$TMP/srv.ext" -out "$TMP/server.crt"
openssl verify -CAfile "$TMP/ca.crt" "$TMP/server.crt"
mkdir -p "$OUT/certs" "$OUT/public"; chmod 755 "$OUT/public"
cp "$TMP/server.crt" "$TMP/server.key" "$OUT/certs/"
cp "$TMP/ca.crt" "$OUT/public/mojelingo-ca.crt"; chmod 644 "$OUT/public/mojelingo-ca.crt"
echo "Gotowe. Wazny do: $(openssl x509 -in "$OUT/certs/server.crt" -noout -enddate | cut -d= -f2)"
