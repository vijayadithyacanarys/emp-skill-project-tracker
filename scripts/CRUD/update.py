import requests
def update(access_token,employee_id):
    headers = {
        "Content-Type":"application/json",
        "Authorization":access_token
    }

    name = input("Enter the name of employee: ")
    email = input("Enter the email of the employee: ")
    role_ids = list(map(int, input("Enter roles 1. Admin 2. Manager 3. Employee separated by space: ").split()))
    experience_years= int(input("Enter expirence year: "))
    status  = input("Enter the status active or inactive")

    data ={
  "name": name ,
  "email": email,
  "role_ids": role_ids,
  "experience_years": experience_years,
  "status": status
}
    employee_id=str(employee_id[0])
    url = f"http://127.0.0.1:8000/employees/{employee_id}"

    response = requests.put(url=url, json=data, headers=headers)

    print(response.json())
