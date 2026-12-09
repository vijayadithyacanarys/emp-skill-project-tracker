import requests

def delete(access_token,employee_id):
    headers = {
        "Content-Type":"application/json",
        "Authorization":access_token
    }
    employee_id = str(employee_id[0])
    print("Employee ID:", employee_id)
    print("Type:", type(employee_id))

    url =f"http://127.0.0.1:8000/employees/{employee_id}"

    response = requests.delete(url=url,headers=headers)

    print(response)