import requests

def read(access_token):
    employees =[]

    headers = {
            "Authorization":access_token
    }

    url = "http://127.0.0.1:8000/employees"

    response = requests.get(url=url, headers=headers)

    response = response.json()

    employees =[ { 
                "employee_id": employee["employee_id"],
                 "name":employee["name"]
                 } for employee in response]
    # for index,data in enumerate(response):
    #     print(f'''\n{index + 1} Employee\n
    #     ''') 

    for employee in response:
        print("-------------------------------------------------------------------------------")
        print("employee_id | name | email | role_ids | experience_years | status")
        print(f"{employee["employee_id"]} | {employee["name"]} | {employee["email"]} | {employee["role_ids"]} | {employee["experience_years"]} | {employee["status"]}")
    return employees