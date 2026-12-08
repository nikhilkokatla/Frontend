import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthStore } from '../services/auth-store.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  const token = auth.getToken();
  const isApiRequest = request.url.startsWith('/api/') || request.url.includes('/api/v1');
  const authorizedRequest = token && isApiRequest
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authorizedRequest).pipe(catchError((error: HttpErrorResponse) => {
    const errorCode = error.error?.errorCode ?? error.error?.code ?? error.error?.data?.errorCode;
    if (error.status === 403 && errorCode === 'PASSWORD_CHANGE_REQUIRED') {
      void router.navigate(['/reset-temporary-password']);
    }
    if (error.status === 401) {
      auth.clearSession();
      void router.navigate(['/login']);
    }
    return throwError(() => error);
  }));
};
