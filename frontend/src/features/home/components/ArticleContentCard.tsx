import React from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { SkeletonBox } from "../../../components/Skeleton";
import type { ThemeColors } from "../../../context/ThemeContext";
import { getNewsImageUrl, type ArticleContentBlock } from "../../../services/api";
import { parseArticleContent, type ArticleContentParagraph } from "../utils/articleContent";

interface ArticleContentCardProps {
  colors: ThemeColors;
  isDark: boolean;
  isNews: boolean;
  title: string;
  loadingDetail: boolean;
  contentBlocks: ArticleContentBlock[];
  contentToRender: ArticleContentParagraph[];
  baseFontSize: number;
  baseLineHeight: number;
}

export function ArticleContentCard({
  colors,
  isDark,
  isNews,
  title,
  loadingDetail,
  contentBlocks,
  contentToRender,
  baseFontSize,
  baseLineHeight,
}: ArticleContentCardProps) {
  const accentColor = isNews ? (isDark ? "#60A5FA" : "#2563EB") : colors.primary;
  const headingColor = isNews ? (isDark ? "#93C5FD" : "#1E40AF") : colors.text;

  return (
    <View
      style={{
        backgroundColor: colors.cardBg,
        padding: 18,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        marginBottom: 20,
        borderLeftWidth: 4,
        borderLeftColor: accentColor,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.3 : 0.04,
        shadowRadius: 6,
        elevation: 1,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingBottom: 12,
          marginBottom: 14,
          borderBottomWidth: 1,
          borderBottomColor: colors.cardBorder,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, marginRight: 8 }}>
          <Feather name={isNews ? "file-text" : "clipboard"} size={16} color={accentColor} />
          <Text
            style={{
              fontSize: 13,
              fontWeight: "900",
              color: isNews ? (isDark ? "#60A5FA" : "#1E40AF") : colors.text,
              textTransform: "uppercase",
              letterSpacing: 0.5,
            }}
          >
            {isNews ? "Nội dung bài viết" : "Nội dung chi tiết thông báo"}
          </Text>
        </View>
        {loadingDetail ? <ActivityIndicator size="small" color={accentColor} /> : null}
      </View>

      <View style={{ gap: 14 }}>
        {contentBlocks.length > 0 ? (
          contentBlocks.map((block, idx) => {
            if (block.type === "image" && block.url) {
              return (
                <View key={idx} style={{ marginVertical: 8 }}>
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => {
                      if (block.url) Linking.openURL(block.url);
                    }}
                    style={{
                      borderRadius: 14,
                      overflow: "hidden",
                      backgroundColor: "#0F172A",
                      borderWidth: 1,
                      borderColor: "#E2E8F0",
                    }}
                  >
                    <Image
                      source={{
                        uri: getNewsImageUrl(block.url),
                        headers: {
                          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                        },
                      }}
                      style={{ width: "100%", height: 230 }}
                      resizeMode="cover"
                    />
                  </TouchableOpacity>
                  {block.caption ? (
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.subtext,
                        fontStyle: "italic",
                        textAlign: "center",
                        marginTop: 6,
                        lineHeight: 18,
                        paddingHorizontal: 8,
                      }}
                    >
                      {block.caption}
                    </Text>
                  ) : null}
                </View>
              );
            }

            if (block.type === "text" && block.text) {
              if (block.text.trim().toLowerCase() === title.trim().toLowerCase()) return null;
              return (
                <View key={idx} style={{ gap: 8 }}>
                  {parseArticleContent(block.text).map((paragraph, paragraphIndex) => {
                    if (paragraph.type === "heading") {
                      return (
                        <Text
                          key={paragraphIndex}
                          style={{
                            fontSize: baseFontSize + 1,
                            fontWeight: "800",
                            color: headingColor,
                            lineHeight: baseLineHeight + 3,
                            marginTop: 4,
                          }}
                        >
                          {paragraph.text}
                        </Text>
                      );
                    }
                    if (paragraph.type === "bullet") {
                      return (
                        <View
                          key={paragraphIndex}
                          style={{ flexDirection: "row", alignItems: "flex-start", paddingLeft: 4, gap: 8 }}
                        >
                          <Text
                            style={{
                              fontSize: baseFontSize,
                              color: accentColor,
                              fontWeight: "900",
                              lineHeight: baseLineHeight,
                            }}
                          >
                            •
                          </Text>
                          <Text
                            style={{
                              flex: 1,
                              fontSize: baseFontSize,
                              color: colors.text,
                              lineHeight: baseLineHeight,
                              fontWeight: "500",
                            }}
                          >
                            {paragraph.text}
                          </Text>
                        </View>
                      );
                    }
                    return (
                      <Text
                        key={paragraphIndex}
                        style={{
                          fontSize: baseFontSize,
                          color: colors.text,
                          lineHeight: baseLineHeight,
                          fontWeight: "400",
                        }}
                      >
                        {paragraph.text}
                      </Text>
                    );
                  })}
                </View>
              );
            }
            return null;
          })
        ) : contentToRender.length > 0 ? (
          contentToRender.map((item, idx) => {
            if (item.type === "heading") {
              return (
                <Text
                  key={idx}
                  style={{
                    fontSize: baseFontSize + 1,
                    fontWeight: "800",
                    color: headingColor,
                    lineHeight: baseLineHeight + 3,
                    marginTop: idx > 0 ? 6 : 0,
                  }}
                >
                  {item.text}
                </Text>
              );
            }
            if (item.type === "bullet") {
              return (
                <View
                  key={idx}
                  style={{ flexDirection: "row", alignItems: "flex-start", paddingLeft: 4, gap: 8 }}
                >
                  <Text
                    style={{
                      fontSize: baseFontSize,
                      color: accentColor,
                      fontWeight: "900",
                      lineHeight: baseLineHeight,
                    }}
                  >
                    •
                  </Text>
                  <Text
                    style={{
                      flex: 1,
                      fontSize: baseFontSize,
                      color: colors.text,
                      lineHeight: baseLineHeight,
                      fontWeight: "500",
                    }}
                  >
                    {item.text}
                  </Text>
                </View>
              );
            }
            return (
              <Text
                key={idx}
                style={{
                  fontSize: baseFontSize,
                  color: colors.text,
                  lineHeight: baseLineHeight,
                  fontWeight: "400",
                }}
              >
                {item.text}
              </Text>
            );
          })
        ) : loadingDetail ? (
          <View style={{ gap: 10, paddingVertical: 4 }}>
            <SkeletonBox width="100%" height={14} borderRadius={3} />
            <SkeletonBox width="94%" height={14} borderRadius={3} />
            <SkeletonBox width="98%" height={14} borderRadius={3} />
            <SkeletonBox width="85%" height={14} borderRadius={3} />
            <SkeletonBox width="100%" height={14} borderRadius={3} />
            <SkeletonBox width="70%" height={14} borderRadius={3} />
          </View>
        ) : (
          <Text style={{ fontSize: baseFontSize, color: colors.subtext, lineHeight: baseLineHeight }}>
            Vui lòng mở liên kết bài viết gốc bên dưới để xem toàn văn và tài liệu đính kèm.
          </Text>
        )}
      </View>
    </View>
  );
}
