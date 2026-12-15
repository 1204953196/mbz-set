/** 只处理展示文本，保留国际区号，不误伤更长的课程编号。 */
export function maskMobile(text: string): string {
  return text.replace(/(^|\D)((?:\+?86[ -]?)?)(1[3-9](?:[ -]?\d){9})(?!\d)/g,
    (_, prefix: string, area: string, mobile: string) => {
      const digits = mobile.replace(/\D/g, "");
      return prefix + area + digits.slice(0, 3) + "****" + digits.slice(-4);
    });
}

/** 留资时可能直接在咨询消息中写微信，脱敏仅用于展示，不改变原请求。 */
export function maskContact(text: string): string {
  return maskMobile(text).replace(
    /((?:微信(?:号|账号)?|wechat|\bwx(?=[\s:：=]))(?:是|为|叫)?[\s:：=]*)[a-z0-9_-]{6,}/gi,
    "$1****"
  );
}
