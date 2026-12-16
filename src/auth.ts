import NextAuth from "next-auth";
import Kakao from "next-auth/providers/kakao";
import { openAccount } from "@/lib/userPlans";

declare module "next-auth" {
  interface Session {
    /** "kakao:<회원번호>" */
    uid?: string;
    /** 계정을 만들 때 정한 무작위 값. 탈퇴하면 DB에서 사라져 다른 기기의 로그인도 함께 풀림 */
    key?: string;
  }
}

const kakaoId = process.env.AUTH_KAKAO_ID || process.env.KAKAO_REST_API_KEY; // 카카오 로그인의 ID는 REST API 키와 같음
const kakaoSecret = process.env.AUTH_KAKAO_SECRET;

/** 화면에 보일 로그인 버튼. 키가 모자라면 비어 있고 로그인 없이 예전처럼 동작 */
export type LoginProvider = "kakao";
export const LOGIN_PROVIDERS: LoginProvider[] = process.env.AUTH_SECRET && process.env.MONGODB_URI && kakaoId && kakaoSecret ? ["kakao"] : [];

/** 회원번호만 씀: 닉네임·이메일·사진은 카카오가 보내도 버리고, 쿠키(JWT)에도 DB에도 남기지 않음 */
export const { handlers, auth } = NextAuth({
  trustHost: true,
  pages: { signIn: "/", error: "/" }, // 취소·실패하면 "/?error=…" → proxy 가 고른 언어 지도로 보냄
  session: { strategy: "jwt", maxAge: 90 * 24 * 60 * 60 },
  providers: LOGIN_PROVIDERS.includes("kakao")
    ? [
        Kakao({
          clientId: kakaoId,
          clientSecret: kakaoSecret,
          // 같이 쓰는 PC에서 앞사람 카카오 계정으로 바로 들어가지 않게 계정을 고르게 함
          authorization: "https://kauth.kakao.com/oauth/authorize?scope=&prompt=select_account",
          checks: ["pkce", "state"],
          profile: (p) => ({ id: String(p.id) }),
        }),
      ]
    : [],
  callbacks: {
    jwt: async ({ token, account }) => {
      if (!account) return { uid: token.uid, key: token.key };
      const uid = `${account.provider}:${account.providerAccountId}`;
      return { uid, key: await openAccount(uid) };
    },
    session: ({ session, token }) => ({
      expires: session.expires,
      uid: typeof token.uid === "string" ? token.uid : undefined,
      key: typeof token.key === "string" ? token.key : undefined,
    }),
  },
});
