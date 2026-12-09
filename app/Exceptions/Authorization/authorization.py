from ..app_exception import BaseAppException

class AuthorizationException(BaseAppException):
    def __int__(self):
        pass

class PermissionDeniedException(AuthorizationException):
    def __init__(self):
        super().__int__("Do not have enough permisssion to access this",403)