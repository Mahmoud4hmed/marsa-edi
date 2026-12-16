import json
from django.contrib.auth import authenticate, login, logout
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from .models import User
from .workflow import act, Problem, ROLES
from .reports import report, serialize


def identity(user):
    return dict(id=user.pk, name=user.get_full_name() or user.username, role=user.role,
                email=user.email, active=user.is_active, last_login=user.last_login)


def error(code, status=400):
    return JsonResponse({'error': code}, status=status)


def account(data, pk, actor):
    if data.get('role') not in User.roles or pk == actor.pk:
        return error('forbidden', 403)
    if pk:
        user = User.objects.filter(pk=pk, is_superuser=False).first()
        if not user or type(data.get('active')) is not bool:
            return error('invalid')
        user.is_active = data['active']
        user.role = data['role']
    else:
        name = data.get('name', '').strip()
        email = data.get('email', '').lower().strip()
        if not name or len(name) > 150 or len(email) > 150:
            return error('invalid')
        try:
            validate_email(email)
        except ValidationError:
            return error('emailError')
        if User.objects.filter(email__iexact=email).exists() or User.objects.filter(username=email).exists():
            return error('duplicate')
        user = User(username=email, email=email, first_name=name, role=data['role'])
        password = data.get('password', '')
        try:
            validate_password(password, user)
        except ValidationError:
            return error('weak')
        user.set_password(password)
    user.save()
    return JsonResponse(identity(user))


@never_cache
@ensure_csrf_cookie
def api(request, route, pk=None):
    post = request.method == 'POST'
    if not post and request.method != 'GET':
        return error('immutable', 405)
    try:
        data = json.loads(request.body) if post else {}
        if not isinstance(data, dict) or any(type(v) not in (int, str, bool) for v in data.values()):
            return error('invalid')
        if route == 'login' and post:
            email = str(data.get('email', '')).strip()
            username = User.objects.filter(email__iexact=email).values_list('username', flat=True).first()
            user = authenticate(request, username=username or '', password=str(data.get('password', '')))
            if not user or user.role not in User.roles:
                return error('credentials', 401)
            login(request, user)
            return JsonResponse(identity(user))
        user = request.user
        if route == 'session' and not post and pk is None:
            if not user.is_authenticated:
                return JsonResponse({'user': None})
            route = 'state'
        if not user.is_authenticated or user.role not in User.roles:
            return error('login', 401)
        if route == 'logout' and post:
            logout(request)
            return JsonResponse({})
        if route == 'users':
            if user.role != 'manager':
                return error('forbidden', 403)
            if post:
                with transaction.atomic():
                    return account(data, pk, user)
            return JsonResponse({'users': [identity(u) for u in User.objects.filter(is_superuser=False)]})
        if route == 'customs' and user.role not in ('customs', 'manager'):
            return error('forbidden', 403)
        if route in ('state','customs','shipments','messages') and not post:
            if pk and route not in ('shipments','messages'):
                return error('missing',404)
            result = report(user,route,pk)
            if route == 'state':
                result['user'] = identity(user)
            return JsonResponse(result)
        if post and route in ROLES and not pk:
            return JsonResponse(serialize(user,act(user,route,data)))
        if post and route=='messages':
            return error('immutable',405)
        return error('missing', 404)
    except Problem as exc:
        return JsonResponse(dict(error=exc.code,fields=exc.fields),status=exc.status)
    except (ValueError, TypeError, AttributeError, OverflowError):
        return error('invalid')
