import requests
from typing import Literal,List
def create(access_token):
    headers = {
        "Content-Type":"application/json",
        "Authorization":access_token
    }

    EmployeeStatus = Literal["active", "inactive"]

    name = input("Enter the name of employee: ")
    email = input("Enter the email of the employee: ")
    role_ids = list(map(int, input("Enter roles 1. Admin 2. Manager 3. Employee separated by space: ").split()))
    experience_years= int(input("Enter expirence year: "))
    status = input("Enter the status active or inactive ")

    print(email)
    data ={
  "name": str(name),
  "email": str(email),
  "role_ids": (role_ids),
  "experience_years": experience_years,
  "status": str(status)
}
    import json

    print(json.dumps(data, indent=4))
    print(type(data["email"]))
    url = "http://127.0.0.1:8000/employees/"
    try:
        response = requests.post(url=url, json=data, headers=headers)

        response = response.json()
        print(response)
    except RuntimeError as e:
        raise e

