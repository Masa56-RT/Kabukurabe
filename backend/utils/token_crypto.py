import os
from cryptography.fernet import Fernet

def encrypt_token(token: str) -> str:
    key = os.environ["TOKEN_ENCRYPTION_KEY"]
    f = Fernet(key)

    encrypted_token = f.encrypt(token.encode("utf-8"))
    return encrypted_token.decode("utf-8")


def decrypt_token(encrypted_token: str) -> str:
    key = os.environ["TOKEN_ENCRYPTION_KEY"]
    f = Fernet(key)

    decrypted_token = f.decrypt(encrypted_token.encode("utf-8"))
    return decrypted_token.decode("utf-8")