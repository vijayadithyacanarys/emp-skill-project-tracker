import requests

def login():

    headers={
        "Content-Type":"application/json"
    }

    email = input("Enter your email: ")
    password=input("Enter your password: ")

    data = {
        "email":str(email),
        "password":str(password)
    }

    url = "http://127.0.0.1:8000/auth/login"

    response = requests.post(url=url, json=data, headers=headers)

    response = response.json()

    return f"{response['token_type']} {response["access_token"]}"

    

if __name__ == "__main__":
    login()